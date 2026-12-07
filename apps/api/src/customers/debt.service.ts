import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { todayVN } from '../common/dates';
import { PrismaService } from '../prisma/prisma.service';

// Có thể truyền vào client của một transaction (tx) để tính trong cùng transaction (bước 6)
type Db = PrismaClient | Prisma.TransactionClient;

export interface DebtSummary {
  customerId: number;
  creditLimit: string;
  currentDebt: string; // còn nợ các đơn đã hoàn tất
  overdueDebt: string; // trong đó đã quá hạn
  dueSoonDebt: string; // trong đó đến hạn trong 7 ngày tới
  openOrdersAmount: string; // đơn đã xác nhận / đang giao: chưa thành nợ nhưng đã cam kết
  availableCredit: string; // = hạn mức - nợ hiện tại - đơn đang mở (có thể âm)
}

/**
 * Công nợ KHÔNG lưu sẵn trên bảng khách, mà luôn tính từ đơn hàng:
 *   còn nợ của đơn = total_amount - paid_amount, chỉ tính đơn COMPLETED.
 * Một câu SQL với FILTER để lấy mọi con số trong một lần quét.
 */
@Injectable()
export class DebtService {
  constructor(private readonly prisma: PrismaService) {}

  async summaries(customerIds: number[], db: Db = this.prisma): Promise<Map<number, DebtSummary>> {
    const result = new Map<number, DebtSummary>();
    if (customerIds.length === 0) return result;

    const today = todayVN();
    const rows = await db.$queryRaw<
      {
        id: number;
        credit_limit: Prisma.Decimal;
        current_debt: Prisma.Decimal;
        overdue_debt: Prisma.Decimal;
        due_soon_debt: Prisma.Decimal;
        open_orders: Prisma.Decimal;
      }[]
    >`
      SELECT c.id,
             c.credit_limit,
             COALESCE(SUM(o.total_amount - o.paid_amount) FILTER (WHERE o.status = 'COMPLETED'), 0) AS current_debt,
             COALESCE(SUM(o.total_amount - o.paid_amount) FILTER (
               WHERE o.status = 'COMPLETED' AND o.due_date < ${today}::date), 0) AS overdue_debt,
             COALESCE(SUM(o.total_amount - o.paid_amount) FILTER (
               WHERE o.status = 'COMPLETED' AND o.due_date >= ${today}::date
                 AND o.due_date < ${today}::date + 7), 0) AS due_soon_debt,
             COALESCE(SUM(o.total_amount) FILTER (WHERE o.status IN ('CONFIRMED', 'DELIVERING')), 0) AS open_orders
      FROM customers c
      LEFT JOIN orders o ON o.customer_id = c.id
      WHERE c.id IN (${Prisma.join(customerIds)})
      GROUP BY c.id`;

    for (const r of rows) {
      const available = r.credit_limit.minus(r.current_debt).minus(r.open_orders);
      result.set(r.id, {
        customerId: r.id,
        creditLimit: r.credit_limit.toString(),
        currentDebt: r.current_debt.toString(),
        overdueDebt: r.overdue_debt.toString(),
        dueSoonDebt: r.due_soon_debt.toString(),
        openOrdersAmount: r.open_orders.toString(),
        availableCredit: available.toString(),
      });
    }
    return result;
  }

  async summary(customerId: number, db: Db = this.prisma): Promise<DebtSummary | undefined> {
    return (await this.summaries([customerId], db)).get(customerId);
  }
}
