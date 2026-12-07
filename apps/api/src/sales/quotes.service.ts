import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { docCode } from '../common/codes';
import { parseDateOnly, todayVN } from '../common/dates';
import { skipTake } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { LinePricingService } from './line-pricing.service';
import { OrdersService } from './orders.service';
import { CreateQuoteDto, QuoteQuery, QuoteRequestQuery, UpdateQuoteRequestDto } from './sales.dto';

/**
 * Yêu cầu báo giá (từ web) → Báo giá (DRAFT → SENT → ACCEPTED / REJECTED / EXPIRED) → Đơn hàng.
 */
@Injectable()
export class QuotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly linePricing: LinePricingService,
    private readonly orders: OrdersService,
  ) {}

  // ─────────── Yêu cầu báo giá ───────────

  async listRequests(q: QuoteRequestQuery) {
    const where: Prisma.QuoteRequestWhereInput = { status: q.status };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.quoteRequest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: { product: { select: { code: true, name: true } }, customer: { select: { code: true, name: true } } },
        ...skipTake(q),
      }),
      this.prisma.quoteRequest.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  async updateRequest(id: number, dto: UpdateQuoteRequestDto) {
    const found = await this.prisma.quoteRequest.count({ where: { id } });
    if (!found) throw new NotFoundException('Không tìm thấy yêu cầu báo giá');
    return this.prisma.quoteRequest.update({ where: { id }, data: dto });
  }

  // ─────────── Báo giá ───────────

  async create(dto: CreateQuoteDto, userId: number) {
    const validUntil = parseDateOnly(dto.validUntil);
    if (validUntil < todayVN()) throw new BadRequestException('Hạn báo giá không được trước hôm nay');
    const customer = await this.prisma.customer.findUnique({ where: { id: dto.customerId } });
    if (!customer || !customer.isActive) throw new NotFoundException('Không tìm thấy khách hàng');
    const lines = await this.linePricing.priceLines(customer, dto.items);
    const shippingFee = dto.shippingFee ?? 0;

    return this.prisma.$transaction(async (tx) => {
      const quote = await tx.quote.create({
        data: {
          code: `TMP-${randomUUID()}`,
          customerId: customer.id,
          quoteRequestId: dto.quoteRequestId,
          validUntil,
          deliveryAddress: dto.deliveryAddress ?? [customer.address, customer.province].filter(Boolean).join(', '),
          shippingFee,
          ...LinePricingService.totals(lines, shippingFee),
          note: dto.note,
          createdById: userId,
          items: { create: lines },
        },
      });
      // Yêu cầu từ web đã được báo giá → đánh dấu và gắn với khách
      if (dto.quoteRequestId) {
        await tx.quoteRequest.update({
          where: { id: dto.quoteRequestId },
          data: { status: 'QUOTED', customerId: customer.id },
        });
      }
      return tx.quote.update({
        where: { id: quote.id },
        data: { code: docCode('BG', quote.createdAt, quote.id) },
        include: { items: true },
      });
    });
  }

  /** DRAFT → SENT */
  async send(id: number) {
    await this.transition(id, 'DRAFT', 'SENT');
    return this.detail(id);
  }

  /** DRAFT/SENT → REJECTED */
  async reject(id: number) {
    const res = await this.prisma.quote.updateMany({
      where: { id, status: { in: ['DRAFT', 'SENT'] } },
      data: { status: 'REJECTED' },
    });
    if (res.count === 0) throw new ConflictException('Báo giá không tồn tại hoặc không còn ở trạng thái nháp / đã gửi');
    return this.detail(id);
  }

  /**
   * Khách đồng ý: SENT → ACCEPTED và tạo đơn PENDING với đúng giá trong báo giá (cùng transaction).
   * Báo giá quá hạn thì chuyển EXPIRED và báo lỗi.
   */
  async accept(id: number, userId: number) {
    const quote = await this.prisma.quote.findUnique({ where: { id }, include: { items: true } });
    if (!quote) throw new NotFoundException('Không tìm thấy báo giá');
    if (quote.validUntil < todayVN()) {
      await this.prisma.quote.updateMany({ where: { id, status: { in: ['DRAFT', 'SENT'] } }, data: { status: 'EXPIRED' } });
      throw new ConflictException('Báo giá đã quá hạn, hãy lập báo giá mới');
    }

    return this.prisma.$transaction(async (tx) => {
      // UPDATE có điều kiện: bấm "đồng ý" hai lần thì chỉ lần đầu tạo đơn
      const res = await tx.quote.updateMany({ where: { id, status: 'SENT' }, data: { status: 'ACCEPTED' } });
      if (res.count === 0) throw new ConflictException('Chỉ báo giá đã gửi khách mới chuyển thành đơn được');

      return this.orders.insertOrder(tx, {
        customerId: quote.customerId,
        quoteId: quote.id,
        deliveryAddress: quote.deliveryAddress,
        shippingFee: quote.shippingFee,
        note: quote.note,
        lines: quote.items.map((i) => ({
          productId: i.productId,
          quantityKg: i.quantityKg,
          pricePerTon: i.pricePerTon,
          lineAmount: i.lineAmount,
          vatRate: i.vatRate, // giữ thuế suất của báo giá (khách đã đồng ý con số này)
          vatAmount: i.vatAmount,
        })),
        userId,
      });
    });
  }

  async list(q: QuoteQuery) {
    const where: Prisma.QuoteWhereInput = { status: q.status, customerId: q.customerId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.quote.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: { customer: { select: { code: true, name: true } } },
        ...skipTake(q),
      }),
      this.prisma.quote.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  async detail(id: number) {
    const quote = await this.prisma.quote.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, code: true, name: true, priceGroup: true } },
        items: { include: { product: { select: { code: true, name: true } } } },
        quoteRequest: true,
        order: { select: { id: true, code: true, status: true } },
        createdBy: { select: { fullName: true } },
      },
    });
    if (!quote) throw new NotFoundException('Không tìm thấy báo giá');
    return quote;
  }

  private async transition(id: number, from: 'DRAFT' | 'SENT', to: 'SENT' | 'ACCEPTED') {
    const res = await this.prisma.quote.updateMany({ where: { id, status: from }, data: { status: to } });
    if (res.count === 0) throw new ConflictException(`Báo giá không tồn tại hoặc không ở trạng thái ${from}`);
  }
}
