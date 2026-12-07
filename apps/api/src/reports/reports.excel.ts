import ExcelJS from 'exceljs';
import type { ReportsService } from './reports.service';

// Tạo file Excel báo cáo. Tiền và kg ghi dạng SỐ (không phải chữ) để người dùng tự cộng, lọc, vẽ biểu đồ trong Excel.

type Sales = Awaited<ReturnType<ReportsService['sales']>>;
type Debts = Awaited<ReturnType<ReportsService['debts']>>;
type LowStock = Awaited<ReturnType<ReportsService['lowStock']>>;

const GREEN = 'FF0B5226';
const GOLD = 'FFFFF8E3';
const MONEY = '#,##0';

interface Col {
  header: string;
  key: string;
  width: number;
  money?: boolean; // định dạng 1.234.567
  sum?: boolean; // có dòng tổng bằng công thức SUM
}

/** Thêm một trang tính dạng bảng: tiêu đề, dòng tiêu đề cột, dữ liệu, dòng tổng (công thức), cố định dòng đầu */
function addTable(wb: ExcelJS.Workbook, name: string, title: string, cols: Col[], rows: Record<string, unknown>[]) {
  const ws = wb.addWorksheet(name);
  ws.addRow([title]).font = { bold: true, size: 13, color: { argb: GREEN } };
  ws.addRow([]);

  const header = ws.addRow(cols.map((c) => c.header));
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREEN } };
    cell.alignment = { vertical: 'middle', wrapText: true };
  });
  const headerRow = header.number;

  for (const r of rows) ws.addRow(cols.map((c) => r[c.key] ?? null));
  const lastRow = ws.lastRow?.number ?? headerRow;

  cols.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    col.width = c.width;
    if (c.money) col.numFmt = MONEY;
  });

  if (rows.length > 0 && cols.some((c) => c.sum)) {
    const total = ws.addRow(
      cols.map((c, i) => {
        if (i === 0) return 'Tổng';
        if (!c.sum) return null;
        const letter = ws.getColumn(i + 1).letter;
        // Công thức để người dùng sửa số vẫn tự cộng lại; kèm kết quả tính sẵn cho trình xem không tính công thức
        const result = rows.reduce((s, r) => s + Number(r[c.key] ?? 0), 0);
        return { formula: `SUM(${letter}${headerRow + 1}:${letter}${lastRow})`, result };
      }),
    );
    total.font = { bold: true };
    total.eachCell((cell) => (cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GOLD } }));
  }

  ws.views = [{ state: 'frozen', ySplit: headerRow }];
  ws.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: headerRow, column: cols.length } };
  return ws;
}

const n = (v: string | number) => Number(v); // Decimal (chuỗi) → số cho ô Excel
/** "2026-12-07" → "07/12/2026" (kiểu ngày quen thuộc của kế toán Việt Nam) */
const vnDate = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : null);

export async function buildReportWorkbook(data: {
  byDay: Sales;
  byMonth: Sales;
  byCustomer: Sales;
  byProduct: Sales;
  debts: Debts;
  lowStock: LowStock;
}): Promise<Buffer> {
  const { byMonth, debts } = data;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Nông sản Phù Sa (demo)';
  wb.created = new Date();
  const period = `từ ${vnDate(byMonth.from)} đến ${vnDate(byMonth.to)}`;

  // 1. Tổng hợp
  const t = byMonth.totals;
  const sum = wb.addWorksheet('Tổng hợp');
  sum.addRow(['BÁO CÁO BÁN HÀNG, CÔNG NỢ']).font = { bold: true, size: 14, color: { argb: GREEN } };
  sum.addRow([`Doanh thu, sản lượng ${period} (theo ngày hoàn tất đơn). Công nợ tính đến ${vnDate(debts.asOf)}.`]);
  sum.addRow(['Công ty giả, dữ liệu giả, chỉ dùng để demo.']).font = { italic: true, color: { argb: 'FF888888' } };
  sum.addRow([]);
  const lines: [string, number, boolean][] = [
    ['Số đơn hoàn tất', t.orderCount, false],
    ['Sản lượng giao (kg)', t.quantityKg, true],
    ['Doanh thu hàng, chưa thuế (đ)', n(t.goodsAmount), true],
    ['Phí vận chuyển (đ)', n(t.shippingFee), true],
    ['Doanh thu chưa thuế (đ)', n(t.revenue), true],
    ['Thuế GTGT (đ)', n(t.vatAmount), true],
    ['Tổng thanh toán, gồm thuế (đ)', n(t.totalPayable), true],
    ['Tổng công nợ (đ)', n(debts.totals.total), true],
    [`Đến hạn trong ${debts.dueSoonDays} ngày (đ)`, n(debts.totals.dueSoon), true],
    [
      'Quá hạn (đ)',
      n(debts.totals.overdue1to30) + n(debts.totals.overdue31to60) + n(debts.totals.overdueOver60),
      true,
    ],
  ];
  for (const [label, value, fmt] of lines) {
    const row = sum.addRow([label, value]);
    if (fmt) row.getCell(2).numFmt = MONEY;
  }
  sum.getColumn(1).width = 34;
  sum.getColumn(2).width = 20;

  // 2–5. Doanh thu, sản lượng theo từng cách nhóm
  // Theo sản phẩm: một đơn có thể có nhiều sản phẩm, nên cột số đơn KHÔNG cộng dồn được (sẽ đếm trùng)
  const salesCols = (first: string, perProduct = false): Col[] => [
    { header: first, key: 'label', width: 34 },
    perProduct
      ? { header: 'Số đơn có SP này', key: 'orderCount', width: 12 }
      : { header: 'Số đơn', key: 'orderCount', width: 10, sum: true },
    { header: 'Sản lượng (kg)', key: 'quantityKg', width: 16, money: true, sum: true },
    { header: 'Doanh thu hàng, chưa thuế (đ)', key: 'goodsAmount', width: 20, money: true, sum: true },
    { header: 'Thuế GTGT (đ)', key: 'vatAmount', width: 16, money: true, sum: true },
    { header: 'Tiền hàng gồm thuế (đ)', key: 'goodsWithVat', width: 20, money: true, sum: true },
  ];
  const salesRows = (s: Sales, withCode: boolean) =>
    s.rows.map((r) => ({
      ...r,
      label: withCode ? `${r.key} · ${r.label}` : r.label,
      goodsAmount: n(r.goodsAmount),
      vatAmount: n(r.vatAmount),
      goodsWithVat: n(r.goodsAmount) + n(r.vatAmount),
    }));

  addTable(wb, 'Theo tháng', `Doanh thu, sản lượng theo tháng ${period}`, salesCols('Tháng'), salesRows(data.byMonth, false));
  addTable(wb, 'Theo ngày', `Doanh thu, sản lượng theo ngày ${period}`, salesCols('Ngày'), salesRows(data.byDay, false));
  addTable(wb, 'Theo khách', `Doanh thu theo khách hàng ${period} (cao xuống thấp)`, salesCols('Khách hàng'), salesRows(data.byCustomer, true));
  addTable(wb, 'Theo sản phẩm', `Doanh thu, sản lượng theo sản phẩm ${period}`, salesCols('Sản phẩm', true), salesRows(data.byProduct, true));

  // 6. Công nợ theo tuổi nợ
  addTable(
    wb,
    'Công nợ',
    `Công nợ theo tuổi nợ, tính đến ${vnDate(debts.asOf)}`,
    [
      { header: 'Mã', key: 'code', width: 9 },
      { header: 'Khách hàng', key: 'name', width: 34 },
      { header: 'Điện thoại', key: 'phone', width: 13 },
      { header: 'Hạn mức', key: 'creditLimit', width: 16, money: true },
      { header: 'Tổng nợ', key: 'total', width: 16, money: true, sum: true },
      { header: 'Chưa đến hạn', key: 'notDue', width: 16, money: true, sum: true },
      { header: `Đến hạn ≤ ${debts.dueSoonDays} ngày`, key: 'dueSoon', width: 16, money: true, sum: true },
      { header: 'Quá hạn 1–30 ngày', key: 'overdue1to30', width: 16, money: true, sum: true },
      { header: 'Quá hạn 31–60 ngày', key: 'overdue31to60', width: 16, money: true, sum: true },
      { header: 'Quá hạn trên 60 ngày', key: 'overdueOver60', width: 16, money: true, sum: true },
      { header: 'Hạn cũ nhất', key: 'oldestDueDate', width: 13 },
    ],
    debts.rows.map((r) => ({
      ...r,
      creditLimit: n(r.creditLimit),
      total: n(r.total),
      notDue: n(r.notDue),
      dueSoon: n(r.dueSoon),
      overdue1to30: n(r.overdue1to30),
      overdue31to60: n(r.overdue31to60),
      overdueOver60: n(r.overdueOver60),
      oldestDueDate: vnDate(r.oldestDueDate),
    })),
  );

  // 7. Đơn cần đòi
  addTable(
    wb,
    'Đơn cần đòi',
    `Đơn quá hạn hoặc đến hạn trong ${debts.dueSoonDays} ngày, tính đến ${vnDate(debts.asOf)}`,
    [
      { header: 'Mã đơn', key: 'code', width: 15 },
      { header: 'Khách hàng', key: 'customerName', width: 34 },
      { header: 'Điện thoại', key: 'phone', width: 13 },
      { header: 'Hạn trả', key: 'dueDate', width: 12 },
      { header: 'Quá hạn (ngày)', key: 'daysOverdue', width: 14 },
      { header: 'Còn nợ (đ)', key: 'outstanding', width: 16, money: true, sum: true },
    ],
    debts.orders.map((o) => ({ ...o, dueDate: vnDate(o.dueDate), outstanding: n(o.outstanding), daysOverdue: o.daysOverdue > 0 ? o.daysOverdue : 0 })),
  );

  // 8. Tồn kho thấp
  addTable(
    wb,
    'Tồn kho thấp',
    'Sản phẩm có tồn "có thể bán" dưới mức tối thiểu (tại thời điểm xuất file)',
    [
      { header: 'Mã', key: 'code', width: 14 },
      { header: 'Sản phẩm', key: 'name', width: 30 },
      { header: 'Có thể bán (kg)', key: 'availableKg', width: 16, money: true },
      { header: 'Tối thiểu (kg)', key: 'minStockKg', width: 16, money: true },
      { header: 'Thiếu (kg)', key: 'shortKg', width: 14, money: true },
    ],
    data.lowStock.map((s) => ({ ...s, shortKg: s.minStockKg - s.availableKg })),
  );

  return Buffer.from(await wb.xlsx.writeBuffer());
}
