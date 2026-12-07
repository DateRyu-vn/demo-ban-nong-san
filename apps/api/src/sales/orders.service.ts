import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuthUser } from '../auth/auth.types';
import { docCode } from '../common/codes';
import { startOfDayVN } from '../common/dates';
import { skipTake } from '../common/pagination';
import { DebtService } from '../customers/debt.service';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { LinePricingService, PricedLine } from './line-pricing.service';
import { CreateOrderDto, OrderQuery } from './sales.dto';
import { StockReservationService } from './stock-reservation.service';

type Tx = Prisma.TransactionClient;

// Transaction có thể phải chờ khoá khi nhiều người thao tác cùng lúc → cho thời gian rộng hơn mặc định (5 s)
export const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 };

/** Khoá dòng đơn hàng (SELECT ... FOR UPDATE) và kiểm tra trạng thái cho phép */
export async function lockOrder(tx: Tx, orderId: number, allowed: OrderStatus[]) {
  const [order] = await tx.$queryRaw<{ id: number; code: string; status: OrderStatus; customer_id: number }[]>`
    SELECT id, code, status, customer_id FROM orders WHERE id = ${orderId} FOR UPDATE`;
  if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
  if (!allowed.includes(order.status)) {
    throw new ConflictException(`Đơn ${order.code} đang ở trạng thái ${order.status}, không thực hiện được thao tác này`);
  }
  return order;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly linePricing: LinePricingService,
    private readonly reservation: StockReservationService,
    private readonly debt: DebtService,
    private readonly settings: SettingsService,
  ) {}

  // ─────────── Tạo đơn ───────────

  /** Tạo đơn trực tiếp (không qua báo giá). Đơn ở trạng thái PENDING, CHƯA giữ hàng. */
  async create(dto: CreateOrderDto, userId: number) {
    const customer = await this.prisma.customer.findUnique({ where: { id: dto.customerId } });
    if (!customer || !customer.isActive) throw new NotFoundException('Không tìm thấy khách hàng');
    const lines = await this.linePricing.priceLines(customer, dto.items);

    return this.prisma.$transaction((tx) =>
      this.insertOrder(tx, {
        customerId: customer.id,
        deliveryAddress: dto.deliveryAddress ?? [customer.address, customer.province].filter(Boolean).join(', '),
        shippingFee: dto.shippingFee ?? 0,
        note: dto.note,
        lines,
        userId,
      }),
    );
  }

  /**
   * Ghi đơn + dòng đơn. Giá trong dòng đơn là bản SAO CHÉP giá chốt (không tham chiếu bảng giá),
   * nên sau này bảng giá đổi thì đơn cũ vẫn giữ nguyên. Dùng chung cho tạo trực tiếp và từ báo giá.
   */
  async insertOrder(
    tx: Tx,
    data: {
      customerId: number;
      quoteId?: number;
      deliveryAddress?: string | null;
      shippingFee: number | Prisma.Decimal;
      note?: string | null;
      lines: PricedLine[];
      userId: number;
    },
  ) {
    const order = await tx.order.create({
      data: {
        code: `TMP-${randomUUID()}`,
        customerId: data.customerId,
        quoteId: data.quoteId,
        deliveryAddress: data.deliveryAddress,
        shippingFee: data.shippingFee,
        ...LinePricingService.totals(data.lines, data.shippingFee),
        note: data.note,
        createdById: data.userId,
        items: {
          create: data.lines.map((l) => ({
            productId: l.productId,
            quantityKg: l.quantityKg,
            pricePerTon: l.pricePerTon,
            lineAmount: l.lineAmount,
            vatRate: l.vatRate,
            vatAmount: l.vatAmount,
          })),
        },
      },
    });
    const code = docCode('DH', order.createdAt, order.id);
    await tx.auditLog.create({
      data: { userId: data.userId, action: 'ORDER_CREATE', entityType: 'Order', entityId: String(order.id), detail: { code } },
    });
    return tx.order.update({ where: { id: order.id }, data: { code }, include: { items: true } });
  }

  // ─────────── Xác nhận đơn: kiểm tra hạn mức + giữ hàng ───────────

  /**
   * Thứ tự trong MỘT transaction:
   *  1. Khoá đơn (chỉ PENDING mới được xác nhận; hai lần bấm cùng lúc thì lần sau bị từ chối).
   *  2. Khoá dòng khách hàng, rồi tính công nợ. Hai đơn của cùng một khách xác nhận cùng lúc
   *     phải xếp hàng, nên không thể cả hai cùng "lọt" hạn mức.
   *  3. Vượt hạn mức → từ chối, trừ khi Chủ xác nhận với overrideCredit = true.
   *  4. Giữ hàng theo lô (FIFO, có khoá). Thiếu hàng → huỷ cả transaction.
   *  5. Chuyển đơn sang CONFIRMED, ghi nhật ký.
   */
  async confirm(orderId: number, user: AuthUser, overrideCredit = false) {
    return this.prisma.$transaction(async (tx) => {
      const locked = await lockOrder(tx, orderId, ['PENDING']);
      const order = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: { items: { include: { product: { select: { name: true } } } } },
      });

      // Khoá khách hàng trước khi đọc công nợ
      await tx.$queryRaw`SELECT id FROM customers WHERE id = ${locked.customer_id} FOR UPDATE`;
      const debt = (await this.debt.summary(locked.customer_id, tx))!;
      const exposureAfter = new Prisma.Decimal(debt.currentDebt).plus(debt.openOrdersAmount).plus(order.totalAmount);
      const exceeded = exposureAfter.greaterThan(debt.creditLimit);

      if (exceeded && !(overrideCredit && user.role === 'OWNER')) {
        const detail = {
          creditLimit: debt.creditLimit,
          currentDebt: debt.currentDebt,
          openOrdersAmount: debt.openOrdersAmount,
          thisOrder: order.totalAmount.toString(),
          exceededBy: exposureAfter.minus(debt.creditLimit).toString(),
        };
        if (overrideCredit) throw new ForbiddenException({ message: 'Chỉ Chủ được duyệt vượt hạn mức công nợ', ...detail });
        throw new ConflictException({ message: 'Đơn vượt hạn mức công nợ của khách, cần Chủ duyệt', ...detail });
      }

      const allocations = await this.reservation.reserveForOrder(
        tx,
        { id: order.id, code: order.code },
        order.items.map((i) => ({ id: i.id, productId: i.productId, quantityKg: i.quantityKg, productName: i.product.name })),
        { blockExpiredLots: await this.settings.get('blockExpiredLots', tx), userId: user.id },
      );

      const now = new Date();
      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'CONFIRMED',
          confirmedAt: now,
          ...(exceeded && { creditApprovedById: user.id, creditApprovedAt: now }),
        },
      });
      await tx.auditLog.create({
        data: { userId: user.id, action: 'ORDER_CONFIRM', entityType: 'Order', entityId: String(orderId), detail: { code: order.code, allocations } },
      });
      if (exceeded) {
        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: 'CREDIT_OVERRIDE',
            entityType: 'Order',
            entityId: String(orderId),
            detail: { code: order.code, creditLimit: debt.creditLimit, exposureAfter: exposureAfter.toString() },
          },
        });
      }
      return { ...updated, allocations };
    }, TX_OPTIONS);
  }

  // ─────────── Huỷ đơn ───────────

  /** Huỷ đơn chưa giao. Đơn đã xác nhận thì trả lại phần hàng đang giữ. */
  async cancel(orderId: number, reason: string, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId, ['PENDING', 'CONFIRMED']);
      const releasedKg = await this.reservation.releaseForOrder(tx, order, 'Huỷ', userId);
      const updated = await tx.order.update({ where: { id: orderId }, data: { status: 'CANCELLED', cancelReason: reason } });
      await tx.auditLog.create({
        data: { userId, action: 'ORDER_CANCEL', entityType: 'Order', entityId: String(orderId), detail: { code: order.code, reason, releasedKg } },
      });
      return updated;
    }, TX_OPTIONS);
  }

  // ─────────── Xem ───────────

  async list(q: OrderQuery) {
    const where: Prisma.OrderWhereInput = {
      status: q.status,
      customerId: q.customerId,
      ...(q.search && { code: { contains: q.search, mode: 'insensitive' } }),
      ...((q.from || q.to) && {
        orderedAt: {
          ...(q.from && { gte: startOfDayVN(q.from) }),
          ...(q.to && { lt: new Date(startOfDayVN(q.to).getTime() + 86_400_000) }),
        },
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        orderBy: { orderedAt: 'desc' },
        include: { customer: { select: { code: true, name: true } } },
        ...skipTake(q),
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  /** Khách của đơn (để thu tiền theo đơn) */
  async findCustomer(id: number) {
    const order = await this.prisma.order.findUnique({ where: { id }, select: { customerId: true, status: true } });
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
    if (order.status !== 'COMPLETED') throw new ConflictException('Chỉ thu tiền cho đơn đã hoàn tất');
    return order;
  }

  async detail(id: number) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, code: true, name: true, phone: true, priceGroup: true, paymentTermDays: true } },
        quote: { select: { id: true, code: true } },
        createdBy: { select: { fullName: true } },
        creditApprovedBy: { select: { fullName: true } },
        items: {
          include: {
            product: { select: { code: true, name: true, saleUnit: true, kgPerUnit: true } },
            allocations: { include: { lot: { select: { code: true } } } },
          },
        },
        deliveries: { orderBy: { weighedAt: 'asc' }, include: { lines: { include: { lot: { select: { code: true } } } } } },
        // Các phiếu thu đã gạch vào đơn này (một phiếu thu có thể trả cho nhiều đơn)
        paymentAllocations: {
          orderBy: { payment: { paidAt: 'asc' } },
          include: { payment: { select: { id: true, code: true, amount: true, method: true, reference: true, paidAt: true } } },
        },
      },
    });
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
    return { ...order, outstanding: order.totalAmount.minus(order.paidAmount).toString() };
  }
}
