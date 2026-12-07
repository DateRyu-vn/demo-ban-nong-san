/**
 * KIỂM THỬ TÍCH HỢP cho báo cáo (SQL viết tay), trên CSDL nongsan_phusa_test.
 * Trọng tâm: ranh giới ngày theo giờ Việt Nam, nhóm tuổi nợ, số tổng khớp với công nợ ở trang khách hàng, file Excel đọc lại được.
 */
import ExcelJS from 'exceljs';
import { formatDateOnly, todayVN } from '../src/common/dates';
import { DebtService } from '../src/customers/debt.service';
import { InventoryService } from '../src/inventory/inventory.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { buildReportWorkbook } from '../src/reports/reports.excel';
import { ReportsService } from '../src/reports/reports.service';
import { SettingsService } from '../src/settings/settings.service';

const prisma = new PrismaService();
const reports = new ReportsService(prisma, new InventoryService(prisma, new SettingsService(prisma)));
const debtService = new DebtService(prisma);

const DAY = 86_400_000;
const today = todayVN(); // 00:00 UTC của ngày hôm nay (giờ VN)
const dayOffset = (n: number) => new Date(today.getTime() + n * DAY);

let orderNo = 0;
/** Đơn đã hoàn tất: 1 dòng hàng, có thể có phí vận chuyển */
async function completedOrder(opts: {
  customerId: number;
  productId: number;
  kg: number;
  amount: number;
  shipping?: number;
  vatRate?: number; // thuế suất %, mặc định 0
  paid?: number;
  completedAt: Date;
  dueDate?: Date;
}) {
  orderNo += 1;
  const shipping = opts.shipping ?? 0;
  const vatRate = opts.vatRate ?? 0;
  const vat = (opts.amount * vatRate) / 100;
  return prisma.order.create({
    data: {
      code: `DH-T-${orderNo}`,
      customerId: opts.customerId,
      status: 'COMPLETED',
      shippingFee: shipping,
      subtotalAmount: opts.amount,
      vatAmount: vat,
      totalAmount: opts.amount + vat + shipping,
      paidAmount: opts.paid ?? 0,
      completedAt: opts.completedAt,
      dueDate: opts.dueDate ?? dayOffset(30),
      createdById: 1,
      items: {
        create: { productId: opts.productId, quantityKg: opts.kg, deliveredKg: opts.kg, pricePerTon: 1, lineAmount: opts.amount, vatRate, vatAmount: vat },
      },
    },
  });
}

beforeAll(async () => {
  await prisma.$connect();
  await prisma.$executeRawUnsafe(`
    TRUNCATE app_settings, stock_adjustments, audit_logs, payment_allocations, payments, delivery_lines, deliveries,
             order_allocations, order_items, orders, quote_items, quotes, quote_requests,
             stock_movements, lots, price_list_items, customers, products, users
    RESTART IDENTITY CASCADE`);
  await prisma.user.create({ data: { id: 1, email: 'chu@test', fullName: 'Chủ', role: 'OWNER', passwordHash: 'x' } });
  await prisma.product.createMany({
    data: [
      { id: 1, code: 'CAM', slug: 'cam', name: 'Cám lau', category: 'RICE_BRAN', listPricePerTon: 1, minStockKg: 10_000 },
      { id: 2, code: 'TAM', slug: 'tam', name: 'Tấm', category: 'BROKEN_RICE', listPricePerTon: 1, minStockKg: 0 },
    ],
  });
  await prisma.customer.createMany({
    data: [
      { id: 1, code: 'KH1', name: 'Khách A', phone: '0900000001', creditLimit: 1_000_000_000 },
      { id: 2, code: 'KH2', name: 'Khách B', phone: '0900000002' },
    ],
  });

  // Doanh thu: 3 đơn quanh ranh giới tháng 11/12 năm 2026
  // 30/11 23:30 giờ VN = 30/11 16:30 UTC → tháng 11
  await completedOrder({ customerId: 1, productId: 1, kg: 1000, amount: 6_000_000, completedAt: new Date('2026-11-30T16:30:00Z') });
  // 01/12 00:30 giờ VN = 30/11 17:30 UTC → tháng 12 (nếu tính theo UTC sẽ sai thành tháng 11)
  await completedOrder({ customerId: 1, productId: 2, kg: 2000, amount: 10_000_000, shipping: 500_000, completedAt: new Date('2026-11-30T17:30:00Z') });
  // Đơn có thuế 5%: 18.000.000 đ tiền hàng + 900.000 đ thuế
  await completedOrder({ customerId: 2, productId: 1, kg: 3000, amount: 18_000_000, vatRate: 5, completedAt: new Date('2026-12-02T03:00:00Z') });
  // Đơn chưa hoàn tất: không được tính
  await prisma.order.create({ data: { code: 'DH-T-PENDING', customerId: 2, status: 'CONFIRMED', subtotalAmount: 99_000_000, totalAmount: 99_000_000, createdById: 1 } });
});
afterAll(() => prisma.$disconnect());

describe('Doanh thu, sản lượng', () => {
  it('nhóm theo tháng dùng giờ Việt Nam (đơn 00:30 ngày 1/12 thuộc tháng 12)', async () => {
    const r = await reports.sales(reports.period('2026-11-01', '2026-12-31'), 'month');
    expect(r.rows).toEqual([
      { key: '2026-11', label: '11/2026', orderCount: 1, quantityKg: 1000, goodsAmount: '6000000', vatAmount: '0' },
      { key: '2026-12', label: '12/2026', orderCount: 2, quantityKg: 5000, goodsAmount: '28000000', vatAmount: '900000' },
    ]);
    // Doanh thu chưa thuế = tiền hàng + phí vận chuyển; thuế tách riêng; đơn chưa hoàn tất không tính
    expect(r.totals).toEqual({
      orderCount: 3,
      quantityKg: 6000,
      goodsAmount: '34000000',
      shippingFee: '500000',
      revenue: '34500000',
      vatAmount: '900000',
      totalPayable: '35400000',
    });
  });

  it('lọc khoảng ngày tính trọn ngày cuối theo giờ VN', async () => {
    const r = await reports.sales(reports.period('2026-12-01', '2026-12-01'), 'day');
    expect(r.rows).toEqual([{ key: '2026-12-01', label: '01/12/2026', orderCount: 1, quantityKg: 2000, goodsAmount: '10000000', vatAmount: '0' }]);
  });

  it('theo khách xếp doanh thu cao xuống thấp; theo sản phẩm cộng đúng', async () => {
    const p = reports.period('2026-11-01', '2026-12-31');
    const byCustomer = await reports.sales(p, 'customer');
    expect(byCustomer.rows.map((r) => [r.key, r.goodsAmount])).toEqual([
      ['KH2', '18000000'],
      ['KH1', '16000000'],
    ]);
    const byProduct = await reports.sales(p, 'product');
    expect(byProduct.rows.map((r) => [r.key, r.quantityKg])).toEqual([
      ['CAM', 4000],
      ['TAM', 2000],
    ]);
  });

  it('khoảng ngày ngược hoặc quá 2 năm bị từ chối', () => {
    expect(() => reports.period('2026-12-02', '2026-12-01')).toThrow();
    expect(() => reports.period('2023-01-01', '2026-12-01')).toThrow();
  });
});

describe('Công nợ theo tuổi nợ', () => {
  beforeAll(async () => {
    // Khách 2 thêm các khoản nợ ở từng nhóm tuổi (đơn hoàn tất từ trước, ngoài khoảng doanh thu ở trên)
    const old = new Date('2026-01-10T03:00:00Z');
    const mk = (amount: number, due: number, paid = 0) =>
      completedOrder({ customerId: 2, productId: 1, kg: 100, amount, paid, completedAt: old, dueDate: dayOffset(due) });
    await mk(1_000_000, -5); // quá hạn 1–30
    await mk(2_000_000, -45); // quá hạn 31–60
    await mk(3_000_000, -90, 1_000_000); // quá hạn > 60, đã trả 1 triệu → còn 2 triệu
    await mk(4_000_000, 3); // đến hạn trong 7 ngày
    await mk(5_000_000, 0); // hạn đúng hôm nay: chưa quá hạn, thuộc "đến hạn"
    await mk(6_000_000, -10, 6_000_000); // đã trả đủ → không còn nợ
  });

  it('chia đúng nhóm, khớp với công nợ ở trang khách hàng (DebtService)', async () => {
    const r = await reports.debts(7);
    const b = r.rows.find((x) => x.code === 'KH2')!;
    expect(b).toMatchObject({
      overdue1to30: '1000000',
      overdue31to60: '2000000',
      overdueOver60: '2000000',
      dueSoon: '9000000', // 4tr (còn 3 ngày) + 5tr (hôm nay)
      notDue: '18900000', // đơn tháng 12 (gồm 5% thuế), hạn 30 ngày
      total: '32900000',
      oldestDueDate: formatDateOnly(dayOffset(-90)),
    });

    // Cùng một con số dù xem ở báo cáo hay ở trang khách hàng
    for (const row of r.rows) {
      const d = (await debtService.summary(row.customerId))!;
      expect(row.total).toBe(d.currentDebt);
      const overdue = Number(row.overdue1to30) + Number(row.overdue31to60) + Number(row.overdueOver60);
      expect(String(overdue)).toBe(d.overdueDebt);
      expect(row.dueSoon).toBe(d.dueSoonDebt);
    }
    // Khách quá hạn đứng đầu
    expect(r.rows[0].code).toBe('KH2');
  });

  it('danh sách đơn cần đòi: hạn sớm nhất trước, không có đơn đã trả đủ, có số ngày quá hạn', async () => {
    const r = await reports.debts(7);
    expect(r.orders.map((o) => o.daysOverdue)).toEqual([90, 45, 5, 0, -3]);
    expect(r.orders.map((o) => o.outstanding)).toEqual(['2000000', '2000000', '1000000', '5000000', '4000000']);
  });
});

describe('Xuất Excel', () => {
  it('file mở lại được, đủ trang tính, tiền là số, dòng tổng là công thức SUM', async () => {
    const p = reports.period('2026-11-01', '2026-12-31');
    const [byDay, byMonth, byCustomer, byProduct, debts, lowStock] = await Promise.all([
      reports.sales(p, 'day'),
      reports.sales(p, 'month'),
      reports.sales(p, 'customer'),
      reports.sales(p, 'product'),
      reports.debts(7),
      reports.lowStock(),
    ]);
    const buf = await buildReportWorkbook({ byDay, byMonth, byCustomer, byProduct, debts, lowStock });

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      'Tổng hợp',
      'Theo tháng',
      'Theo ngày',
      'Theo khách',
      'Theo sản phẩm',
      'Công nợ',
      'Đơn cần đòi',
      'Tồn kho thấp',
    ]);

    // Trang "Theo tháng": tiêu đề ở dòng 3, dữ liệu dòng 4–5, dòng tổng ở dòng 6
    const ws = wb.getWorksheet('Theo tháng')!;
    expect(ws.getCell('D4').value).toBe(6_000_000); // số, không phải chuỗi
    expect(ws.getCell('D6').value).toMatchObject({ formula: 'SUM(D4:D5)', result: 34_000_000 });
    expect(ws.getCell('E6').value).toMatchObject({ formula: 'SUM(E4:E5)', result: 900_000 }); // thuế GTGT tách cột

    // Theo sản phẩm: cột số đơn không có SUM (một đơn nhiều sản phẩm sẽ bị đếm trùng)
    const byProd = wb.getWorksheet('Theo sản phẩm')!;
    expect(byProd.getCell('B6').value).toBeNull();
    expect(byProd.getCell('C6').value).toMatchObject({ formula: 'SUM(C4:C5)', result: 6000 });

    // Sản phẩm CAM không có lô nào → tồn 0 < tối thiểu 10.000 kg → nằm trong tồn kho thấp
    const low = wb.getWorksheet('Tồn kho thấp')!;
    expect(low.getCell('A4').value).toBe('CAM');
    expect(low.getCell('E4').value).toBe(10_000);
  });
});
