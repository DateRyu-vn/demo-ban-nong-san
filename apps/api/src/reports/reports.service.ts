import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { formatDateOnly, startOfDayVN, todayVN } from '../common/dates';
import { InventoryService } from '../inventory/inventory.service';
import { PrismaService } from '../prisma/prisma.service';
import { GroupBy } from './reports.dto';

/**
 * QUY ƯỚC SỐ LIỆU (ghi rõ để báo cáo nào cũng khớp nhau):
 * - Doanh thu, sản lượng ghi nhận khi đơn HOÀN TẤT (completed_at), vì lúc đó mới chốt số cân và số tiền.
 * - Sản lượng = khối lượng giao thực tế (delivered_kg). Doanh thu hàng = tổng tiền dòng CHƯA THUẾ (line_amount).
 *   Thuế GTGT (vat_amount) tách riêng: thuế là tiền thu hộ nhà nước, không phải doanh thu.
 *   Phí vận chuyển tách riêng, không tính vào doanh thu hàng của từng sản phẩm.
 * - Tổng thanh toán = doanh thu hàng + thuế + phí vận chuyển = total_amount của đơn.
 * - Ngày, tháng tính theo giờ Việt Nam.
 * - Công nợ = total_amount - paid_amount của đơn hoàn tất (cùng công thức với DebtService).
 */

export interface Period {
  from: string; // YYYY-MM-DD
  to: string;
  start: Date; // 00:00 giờ VN ngày from
  end: Date; // 00:00 giờ VN ngày sau ngày to (không tính)
}

export interface SalesRow {
  key: string;
  label: string;
  orderCount: number;
  quantityKg: number;
  goodsAmount: string; // chưa thuế
  vatAmount: string;
}

// Mỗi kiểu nhóm tương ứng một đoạn SQL CỐ ĐỊNH (không ghép chuỗi người dùng gửi lên → không bị SQL injection)
const LOCAL_TIME = Prisma.sql`(o.completed_at AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Ho_Chi_Minh')`;
const GROUPING: Record<GroupBy, { key: Prisma.Sql; label: Prisma.Sql; order: Prisma.Sql }> = {
  day: {
    key: Prisma.sql`to_char(${LOCAL_TIME}, 'YYYY-MM-DD')`,
    label: Prisma.sql`to_char(${LOCAL_TIME}, 'DD/MM/YYYY')`,
    order: Prisma.sql`key`,
  },
  month: {
    key: Prisma.sql`to_char(${LOCAL_TIME}, 'YYYY-MM')`,
    label: Prisma.sql`to_char(${LOCAL_TIME}, 'MM/YYYY')`,
    order: Prisma.sql`key`,
  },
  customer: { key: Prisma.sql`c.code`, label: Prisma.sql`c.name`, order: Prisma.sql`goods_amount DESC` },
  product: { key: Prisma.sql`p.code`, label: Prisma.sql`p.name`, order: Prisma.sql`goods_amount DESC` },
};

const MAX_DAYS = 731; // tối đa 2 năm mỗi lần xem

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
  ) {}

  /** Chuẩn hoá khoảng ngày; mặc định từ đầu tháng này đến hôm nay */
  period(from?: string, to?: string): Period {
    const today = formatDateOnly(todayVN());
    const f = from ?? `${today.slice(0, 8)}01`;
    const t = to ?? today;
    if (f > t) throw new BadRequestException('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc');
    const start = startOfDayVN(f);
    const end = new Date(startOfDayVN(t).getTime() + 86_400_000);
    if ((end.getTime() - start.getTime()) / 86_400_000 > MAX_DAYS) {
      throw new BadRequestException('Mỗi lần xem tối đa 2 năm');
    }
    return { from: f, to: t, start, end };
  }

  /** Sản lượng, doanh thu nhóm theo ngày / tháng / khách / sản phẩm, kèm dòng tổng */
  async sales(p: Period, groupBy: GroupBy) {
    const g = GROUPING[groupBy];
    const rows = await this.prisma.$queryRaw<
      { key: string; label: string; order_count: bigint; quantity_kg: bigint; goods_amount: Prisma.Decimal; vat_amount: Prisma.Decimal }[]
    >`
      SELECT ${g.key} AS key, ${g.label} AS label,
             COUNT(DISTINCT o.id)  AS order_count,
             SUM(oi.delivered_kg)  AS quantity_kg,
             SUM(oi.line_amount)   AS goods_amount,
             SUM(oi.vat_amount)    AS vat_amount
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      JOIN customers c    ON c.id = o.customer_id
      JOIN products p     ON p.id = oi.product_id
      WHERE o.status = 'COMPLETED'
        AND o.completed_at AT TIME ZONE 'UTC' >= ${p.start}
        AND o.completed_at AT TIME ZONE 'UTC' <  ${p.end}
      GROUP BY 1, 2
      ORDER BY ${g.order}`;

    // Tổng tính riêng trên bảng orders: số đơn không bị đếm trùng, có cả phí vận chuyển
    const [t] = await this.prisma.$queryRaw<
      {
        order_count: bigint;
        quantity_kg: bigint | null;
        goods_amount: Prisma.Decimal | null;
        vat_amount: Prisma.Decimal | null;
        shipping_fee: Prisma.Decimal | null;
      }[]
    >`
      WITH done AS (
        SELECT o.id, o.subtotal_amount, o.vat_amount, o.shipping_fee
        FROM orders o
        WHERE o.status = 'COMPLETED'
          AND o.completed_at AT TIME ZONE 'UTC' >= ${p.start}
          AND o.completed_at AT TIME ZONE 'UTC' <  ${p.end}
      )
      SELECT (SELECT COUNT(*) FROM done) AS order_count,
             (SELECT SUM(oi.delivered_kg) FROM order_items oi WHERE oi.order_id IN (SELECT id FROM done)) AS quantity_kg,
             (SELECT SUM(subtotal_amount) FROM done) AS goods_amount,
             (SELECT SUM(vat_amount) FROM done) AS vat_amount,
             (SELECT SUM(shipping_fee) FROM done) AS shipping_fee`;

    const goods = t.goods_amount ?? new Prisma.Decimal(0);
    const vat = t.vat_amount ?? new Prisma.Decimal(0);
    const shipping = t.shipping_fee ?? new Prisma.Decimal(0);
    return {
      from: p.from,
      to: p.to,
      groupBy,
      rows: rows.map(
        (r): SalesRow => ({
          key: r.key,
          label: r.label,
          orderCount: Number(r.order_count),
          quantityKg: Number(r.quantity_kg),
          goodsAmount: r.goods_amount.toString(),
          vatAmount: r.vat_amount.toString(),
        }),
      ),
      totals: {
        orderCount: Number(t.order_count),
        quantityKg: Number(t.quantity_kg ?? 0),
        goodsAmount: goods.toString(),
        shippingFee: shipping.toString(),
        revenue: goods.plus(shipping).toString(), // doanh thu chưa thuế = tiền hàng + phí vận chuyển
        vatAmount: vat.toString(),
        totalPayable: goods.plus(shipping).plus(vat).toString(), // = tổng total_amount các đơn hoàn tất
      },
    };
  }

  /**
   * Công nợ theo tuổi nợ (aging) từng khách + danh sách đơn sắp đến hạn / quá hạn.
   * Nhóm tuổi nợ: chưa đến hạn | đến hạn trong N ngày | quá hạn 1–30 | 31–60 | trên 60 ngày.
   */
  async debts(dueSoonDays: number) {
    const today = todayVN();
    const n = dueSoonDays;
    const customers = await this.prisma.$queryRaw<
      {
        id: number;
        code: string;
        name: string;
        phone: string;
        credit_limit: Prisma.Decimal;
        total: Prisma.Decimal;
        not_due: Prisma.Decimal;
        due_soon: Prisma.Decimal;
        overdue_1_30: Prisma.Decimal;
        overdue_31_60: Prisma.Decimal;
        overdue_60: Prisma.Decimal;
        oldest_due: Date | null;
      }[]
    >`
      WITH debt AS (
        SELECT o.customer_id, o.total_amount - o.paid_amount AS amt, o.due_date AS due
        FROM orders o
        WHERE o.status = 'COMPLETED' AND o.total_amount > o.paid_amount
      )
      SELECT c.id, c.code, c.name, c.phone, c.credit_limit,
             SUM(d.amt) AS total,
             COALESCE(SUM(d.amt) FILTER (WHERE d.due IS NULL OR d.due >= ${today}::date + ${n}::int), 0) AS not_due,
             COALESCE(SUM(d.amt) FILTER (WHERE d.due >= ${today}::date AND d.due < ${today}::date + ${n}::int), 0) AS due_soon,
             COALESCE(SUM(d.amt) FILTER (WHERE d.due <  ${today}::date AND d.due >= ${today}::date - 30), 0) AS overdue_1_30,
             COALESCE(SUM(d.amt) FILTER (WHERE d.due <  ${today}::date - 30 AND d.due >= ${today}::date - 60), 0) AS overdue_31_60,
             COALESCE(SUM(d.amt) FILTER (WHERE d.due <  ${today}::date - 60), 0) AS overdue_60,
             MIN(d.due) AS oldest_due
      FROM debt d
      JOIN customers c ON c.id = d.customer_id
      GROUP BY c.id
      ORDER BY (COALESCE(SUM(d.amt) FILTER (WHERE d.due < ${today}::date), 0)) DESC, total DESC`;

    // Đơn cần đòi: đã quá hạn hoặc đến hạn trong N ngày, hạn sớm nhất trước
    const orders = await this.prisma.$queryRaw<
      { id: number; code: string; customer_code: string; customer_name: string; phone: string; due_date: Date; outstanding: Prisma.Decimal; days_overdue: number }[]
    >`
      SELECT o.id, o.code, c.code AS customer_code, c.name AS customer_name, c.phone, o.due_date,
             o.total_amount - o.paid_amount AS outstanding,
             (${today}::date - o.due_date) AS days_overdue
      FROM orders o
      JOIN customers c ON c.id = o.customer_id
      WHERE o.status = 'COMPLETED' AND o.total_amount > o.paid_amount
        AND o.due_date < ${today}::date + ${n}::int
      ORDER BY o.due_date, o.id`;

    const str = (d: Prisma.Decimal) => d.toString();
    const rows = customers.map((c) => ({
      customerId: c.id,
      code: c.code,
      name: c.name,
      phone: c.phone,
      creditLimit: str(c.credit_limit),
      total: str(c.total),
      notDue: str(c.not_due),
      dueSoon: str(c.due_soon),
      overdue1to30: str(c.overdue_1_30),
      overdue31to60: str(c.overdue_31_60),
      overdueOver60: str(c.overdue_60),
      oldestDueDate: c.oldest_due ? formatDateOnly(c.oldest_due) : null,
    }));
    const sum = (k: keyof (typeof rows)[number]) =>
      rows.reduce((s, r) => s.plus(r[k] as string), new Prisma.Decimal(0)).toString();

    return {
      asOf: formatDateOnly(today),
      dueSoonDays: n,
      rows,
      totals: {
        total: sum('total'),
        notDue: sum('notDue'),
        dueSoon: sum('dueSoon'),
        overdue1to30: sum('overdue1to30'),
        overdue31to60: sum('overdue31to60'),
        overdueOver60: sum('overdueOver60'),
      },
      orders: orders.map((o) => ({
        orderId: o.id,
        code: o.code,
        customerCode: o.customer_code,
        customerName: o.customer_name,
        phone: o.phone,
        dueDate: formatDateOnly(o.due_date),
        outstanding: str(o.outstanding),
        daysOverdue: Number(o.days_overdue), // âm = còn bao nhiêu ngày đến hạn
      })),
    };
  }

  /** Sản phẩm có tồn "có thể bán" dưới mức tối thiểu (dùng lại cách tính của trang tồn kho) */
  async lowStock() {
    return (await this.inventory.stockSummary()).filter((s) => s.lowStock);
  }
}
