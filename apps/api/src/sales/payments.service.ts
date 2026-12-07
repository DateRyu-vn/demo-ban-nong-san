import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { docCode } from '../common/codes';
import { formatDateOnly } from '../common/dates';
import { skipTake } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { TX_OPTIONS } from './orders.service';
import { AllocationInputDto, CreateCustomerPaymentDto, PaymentQuery } from './sales.dto';

type Tx = Prisma.TransactionClient;
const D = Prisma.Decimal;

interface OpenOrder {
  id: number;
  code: string;
  completed_at: Date;
  due_date: Date | null;
  total_amount: Prisma.Decimal;
  paid_amount: Prisma.Decimal;
}

/** Đơn còn nợ xếp theo FIFO: hạn trả sớm nhất trước, cùng hạn thì đơn hoàn tất trước, rồi theo id */
function fifoOrder(a: OpenOrder, b: OpenOrder) {
  const due = (o: OpenOrder) => o.due_date?.getTime() ?? Number.MAX_SAFE_INTEGER;
  return due(a) - due(b) || a.completed_at.getTime() - b.completed_at.getTime() || a.id - b.id;
}

/** Chia số tiền vào các đơn theo thứ tự đã xếp; trả về phần phân bổ và phần tiền còn thừa */
function allocateFifo(open: OpenOrder[], amount: Prisma.Decimal) {
  let left = amount;
  const plan: { orderId: number; amount: Prisma.Decimal }[] = [];
  for (const o of open) {
    if (left.lte(0)) break;
    const take = D.min(left, o.total_amount.minus(o.paid_amount));
    plan.push({ orderId: o.id, amount: take });
    left = left.minus(take);
  }
  return { plan, left };
}

/**
 * Phiếu thu theo khách, gạch nợ vào nhiều đơn.
 * Quy tắc chọn: KHÔNG nhận tiền dư (trả trước). Thu vượt tổng nợ thì báo lỗi, để sổ công nợ chỉ có
 * một loại số: nợ của đơn. (Nhận trả trước cần thêm "số dư có" của khách — để sau.)
 */
@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Đơn hoàn tất còn nợ của khách, kèm đề xuất gạch nợ FIFO cho số tiền định thu (không khoá, chỉ để xem) */
  async suggest(customerId: number, amount = 0) {
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId }, select: { id: true, code: true, name: true } });
    if (!customer) throw new NotFoundException('Không tìm thấy khách hàng');
    const open = (await this.openOrders(this.prisma, customerId, false)).sort(fifoOrder);
    const { plan, left } = allocateFifo(open, new D(amount));
    const totalOutstanding = open.reduce((s, o) => s.plus(o.total_amount.minus(o.paid_amount)), new D(0));
    return {
      customer,
      totalOutstanding: totalOutstanding.toString(),
      unallocated: left.toString(), // > 0 nghĩa là số định thu lớn hơn tổng nợ
      orders: open.map((o) => ({
        orderId: o.id,
        code: o.code,
        dueDate: o.due_date ? formatDateOnly(o.due_date) : null,
        totalAmount: o.total_amount.toString(),
        paidAmount: o.paid_amount.toString(),
        outstanding: o.total_amount.minus(o.paid_amount).toString(),
        suggested: (plan.find((p) => p.orderId === o.id)?.amount ?? new D(0)).toString(),
      })),
    };
  }

  /**
   * Ghi phiếu thu. Trong MỘT transaction:
   *  1. Khoá dòng khách (FOR UPDATE): hai phiếu thu của cùng khách phải xếp hàng, phiếu sau thấy số nợ mới nhất.
   *  2. Khoá các đơn còn nợ theo thứ tự id (cùng một thứ tự → không deadlock), xếp FIFO trong bộ nhớ.
   *  3. Lập kế hoạch gạch nợ: tự động FIFO, hoặc theo lựa chọn của kế toán (kiểm tra từng đơn).
   *  4. Cộng paid_amount bằng UPDATE có điều kiện "không vượt tổng tiền" (lớp an toàn thứ hai,
   *     kèm CHECK paid_amount <= total_amount trong CSDL), rồi ghi phiếu thu + các dòng phân bổ.
   */
  async create(dto: CreateCustomerPaymentDto, userId: number) {
    const paidAt = dto.paidAt ? new Date(dto.paidAt) : new Date();
    if (paidAt.getTime() > Date.now() + 60_000) throw new BadRequestException('Ngày thanh toán không được ở tương lai');
    const amount = new D(dto.amount);

    return this.prisma.$transaction(async (tx) => {
      const [customer] = await tx.$queryRaw<{ id: number; code: string }[]>`
        SELECT id, code FROM customers WHERE id = ${dto.customerId} FOR UPDATE`;
      if (!customer) throw new NotFoundException('Không tìm thấy khách hàng');

      const open = (await this.openOrders(tx, customer.id, true)).sort(fifoOrder);
      const plan = dto.allocations ? this.manualPlan(open, dto.allocations, amount) : this.fifoPlan(open, amount);

      // Cập nhật theo thứ tự id (giống thứ tự khoá)
      for (const a of [...plan].sort((x, y) => x.orderId - y.orderId)) {
        const affected = await tx.$executeRaw`
          UPDATE orders SET paid_amount = paid_amount + ${a.amount}
          WHERE id = ${a.orderId} AND status = 'COMPLETED' AND paid_amount + ${a.amount} <= total_amount`;
        if (affected === 0) throw new ConflictException('Số nợ của đơn vừa thay đổi, hãy tải lại và thử lại');
      }

      const payment = await tx.payment.create({
        data: {
          code: `TMP-${randomUUID()}`,
          customerId: customer.id,
          amount,
          method: dto.method,
          reference: dto.reference,
          paidAt,
          note: dto.note,
          createdById: userId,
          allocations: { create: plan.map((a) => ({ orderId: a.orderId, amount: a.amount })) },
        },
      });
      const code = docCode('PT', paidAt, payment.id);
      const codes = Object.fromEntries(open.map((o) => [o.id, o.code]));
      await tx.auditLog.create({
        data: {
          userId,
          action: 'PAYMENT_CREATE',
          entityType: 'Customer',
          entityId: String(customer.id),
          detail: {
            code,
            amount: amount.toString(),
            mode: dto.allocations ? 'manual' : 'fifo',
            allocations: plan.map((a) => ({ order: codes[a.orderId], amount: a.amount.toString() })),
          },
        },
      });
      await tx.payment.update({ where: { id: payment.id }, data: { code } });
      return this.detailIn(tx, payment.id);
    }, TX_OPTIONS);
  }

  async list(q: PaymentQuery) {
    const where: Prisma.PaymentWhereInput = { customerId: q.customerId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        orderBy: [{ paidAt: 'desc' }, { id: 'desc' }],
        include: {
          customer: { select: { id: true, code: true, name: true } },
          allocations: { orderBy: { orderId: 'asc' }, include: { order: { select: { id: true, code: true } } } },
        },
        ...skipTake(q),
      }),
      this.prisma.payment.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  async detail(id: number) {
    return this.detailIn(this.prisma, id);
  }

  // ─────────── Nội bộ ───────────

  private async detailIn(db: Tx | PrismaService, id: number) {
    const payment = await db.payment.findUnique({
      where: { id },
      include: {
        customer: { select: { id: true, code: true, name: true } },
        createdBy: { select: { fullName: true } },
        allocations: {
          orderBy: { orderId: 'asc' },
          include: { order: { select: { id: true, code: true, dueDate: true, totalAmount: true, paidAmount: true } } },
        },
      },
    });
    if (!payment) throw new NotFoundException('Không tìm thấy phiếu thu');
    return payment;
  }

  /** Đơn hoàn tất còn nợ của khách. lock = true: khoá các dòng đơn (theo id) đến hết transaction */
  private openOrders(db: Tx | PrismaService, customerId: number, lock: boolean) {
    const forUpdate = lock ? Prisma.sql`FOR UPDATE` : Prisma.empty;
    return db.$queryRaw<OpenOrder[]>`
      SELECT id, code, completed_at, due_date, total_amount, paid_amount
      FROM orders
      WHERE customer_id = ${customerId} AND status = 'COMPLETED' AND paid_amount < total_amount
      ORDER BY id ${forUpdate}`;
  }

  private fifoPlan(open: OpenOrder[], amount: Prisma.Decimal) {
    if (open.length === 0) throw new ConflictException('Khách không còn đơn nào đang nợ');
    const { plan, left } = allocateFifo(open, amount);
    if (left.gt(0)) {
      const total = amount.minus(left);
      throw new ConflictException(`Số tiền vượt tổng nợ của khách (còn nợ ${total.toString()} đ). Hệ thống chưa nhận tiền trả trước.`);
    }
    return plan;
  }

  private manualPlan(open: OpenOrder[], input: AllocationInputDto[], amount: Prisma.Decimal) {
    const ids = input.map((a) => a.orderId);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('Mỗi đơn chỉ được gạch một lần trên phiếu');
    const plan = input.map((a) => {
      const o = open.find((x) => x.id === a.orderId);
      if (!o) throw new ConflictException(`Đơn #${a.orderId} không phải đơn hoàn tất còn nợ của khách này`);
      const outstanding = o.total_amount.minus(o.paid_amount);
      if (new D(a.amount).gt(outstanding)) {
        throw new ConflictException(`Đơn ${o.code}: số gạch vượt số còn nợ (còn nợ ${outstanding.toString()} đ)`);
      }
      return { orderId: o.id, amount: new D(a.amount) };
    });
    const sum = plan.reduce((s, a) => s.plus(a.amount), new D(0));
    if (!sum.eq(amount)) {
      throw new BadRequestException(`Tổng gạch nợ (${sum.toString()} đ) phải bằng số tiền thu (${amount.toString()} đ)`);
    }
    return plan;
  }
}
