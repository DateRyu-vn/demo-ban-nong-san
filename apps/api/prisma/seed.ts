/**
 * Seed dữ liệu GIẢ cho demo "Nông sản Phù Sa" (công ty giả).
 *
 * Cách làm: mô phỏng 6 tháng hoạt động theo từng ngày, tính mọi thứ trong bộ nhớ
 * (lô nhập, đơn, giữ hàng, chuyến giao, thanh toán) rồi ghi vào CSDL bằng createMany.
 * Nhờ mô phỏng theo thời gian nên số liệu KHỚP NHAU:
 *   tồn lô = nhập - xuất,  giữ hàng = tổng phân bổ còn lại,
 *   đã trả của đơn = tổng gạch nợ vào đơn,  tiền phiếu thu = tổng gạch nợ của phiếu,
 *   tổng đơn = tiền hàng + thuế + phí vận chuyển.
 *
 * Chạy: npm run db:seed   (xoá sạch dữ liệu cũ rồi sinh lại, kết quả luôn giống nhau)
 */
import { PrismaClient, PriceGroup, ProductCategory, SaleUnit } from '@prisma/client';
import { fakerVI as faker } from '@faker-js/faker';
import bcrypt from 'bcryptjs';
import { docCode } from '../src/common/codes'; // cùng cách sinh mã với API: DH-2612-0311

const prisma = new PrismaClient();
faker.seed(2026); // cố định để lần nào seed cũng ra cùng dữ liệu

// Mật khẩu chung cho các tài khoản demo (chỉ dùng ở máy local / bản demo)
const DEMO_PASSWORD = 'PhuSa@2026';
const DAYS = 183; // khoảng 6 tháng
// Đơn đã quá hạn: tỉ lệ trả đủ / (trả đủ + trả một phần); còn lại là chưa trả đồng nào
const OVERDUE_PAID_FULL = 0.98;
const OVERDUE_PAID_PART = 0.995;

// ─────────────────────────── Tiện ích ───────────────────────────

const DAY_MS = 24 * 60 * 60 * 1000;
const today = startOfDay(new Date());
const startDate = new Date(today.getTime() - DAYS * DAY_MS);

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function addDays(d: Date, n: number) {
  return new Date(d.getTime() + n * DAY_MS);
}
function atHour(d: Date, hour: number) {
  const r = new Date(d);
  r.setHours(hour, faker.number.int({ min: 0, max: 59 }), 0, 0);
  return r;
}
function int(min: number, max: number) {
  return faker.number.int({ min, max });
}
function chance(p: number) {
  return faker.number.float({ min: 0, max: 1 }) < p;
}
/** Làm tròn khối lượng về bội số (vd 500 kg) */
function roundTo(n: number, step: number) {
  return Math.max(step, Math.round(n / step) * step);
}
/** Thành tiền = kg × giá/tấn ÷ 1000, làm tròn đến đồng */
function amountOf(kg: number, pricePerTon: number) {
  return Math.round((kg * pricePerTon) / 1000);
}
/** Thuế GTGT của dòng = tiền hàng × thuế suất % (làm tròn đến đồng, cùng cách với API) */
function vatOf(amount: number, ratePct: number) {
  return Math.round((amount * ratePct) / 100);
}
/**
 * Thuế suất GTGT mặc định theo nhóm hàng. SỐ LIỆU DEMO: thực tế mỗi mặt hàng (thức ăn chăn nuôi,
 * gạo bán cho doanh nghiệp...) có quy định riêng, kế toán sẽ xác nhận rồi sửa ở trang sản phẩm.
 */
function vatRateOf(category: ProductCategory) {
  return category === 'BY_PRODUCT' ? 10 : 5;
}
/**
 * Cột kiểu DATE (@db.Date): Prisma lấy phần ngày theo UTC. Ngày giờ địa phương (UTC+7) lúc 00:00
 * là 17:00 hôm trước theo UTC → bị lùi một ngày. Nên đổi sang 00:00 UTC của cùng ngày trước khi ghi.
 */
function dateOnly(d: Date): Date;
function dateOnly(d: Date | null): Date | null;
function dateOnly(d: Date | null) {
  return d ? new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) : null;
}
function vary(base: number | null, spread: number) {
  if (base === null) return null;
  return Number((base + faker.number.float({ min: -spread, max: spread })).toFixed(2));
}

// ─────────────────────────── Dữ liệu gốc ───────────────────────────

type ProductSeed = {
  code: string;
  name: string;
  nameEn: string;
  category: ProductCategory;
  saleUnit: SaleUnit;
  kgPerUnit: number;
  fat: number | null;
  starch: number | null;
  moisture: number | null;
  listPrice: number; // VND / tấn
  minStockKg: number;
  shelfDays: number; // hạn dùng của lô
  demand: number; // tỉ trọng nhu cầu (dùng để mô phỏng)
  description: string;
};

const PRODUCTS: ProductSeed[] = [
  { code: 'CAM-LAU', name: 'Cám lau (cám gạo trắng)', nameEn: 'Fine rice bran', category: 'RICE_BRAN', saleUnit: 'TON', kgPerUnit: 1000, fat: 15, starch: 28, moisture: 12, listPrice: 7_200_000, minStockKg: 40_000, shelfDays: 45, demand: 6, description: 'Cám mịn từ khâu lau bóng gạo, độ béo cao, dùng phối trộn thức ăn heo, gà, cá.' },
  { code: 'CAM-XAY', name: 'Cám xay (cám thô)', nameEn: 'Coarse rice bran', category: 'RICE_BRAN', saleUnit: 'TON', kgPerUnit: 1000, fat: 11, starch: 22, moisture: 12.5, listPrice: 5_600_000, minStockKg: 30_000, shelfDays: 45, demand: 4, description: 'Cám từ khâu xay xát, giá mềm, phù hợp trang trại và đại lý.' },
  { code: 'CAM-TRICH-LY', name: 'Cám trích ly (đã ép dầu)', nameEn: 'De-oiled rice bran', category: 'RICE_BRAN', saleUnit: 'TON', kgPerUnit: 1000, fat: 2, starch: 25, moisture: 11, listPrice: 4_900_000, minStockKg: 30_000, shelfDays: 180, demand: 4, description: 'Cám đã tách dầu, bảo quản lâu, đạm ổn định, nhà máy thức ăn chăn nuôi dùng nhiều.' },
  { code: 'CAM-VIEN-6', name: 'Cám ép viên 6 ly', nameEn: 'Rice bran pellets 6 mm', category: 'PELLET_BRAN', saleUnit: 'BAG_50KG', kgPerUnit: 50, fat: 12, starch: 26, moisture: 11, listPrice: 6_900_000, minStockKg: 15_000, shelfDays: 90, demand: 3, description: 'Viên 6 ly, đóng bao 50 kg, dễ vận chuyển, ít bụi.' },
  { code: 'CAM-VIEN-8', name: 'Cám ép viên 8 ly', nameEn: 'Rice bran pellets 8 mm', category: 'PELLET_BRAN', saleUnit: 'BAG_50KG', kgPerUnit: 50, fat: 12, starch: 26, moisture: 11, listPrice: 6_800_000, minStockKg: 15_000, shelfDays: 90, demand: 2, description: 'Viên 8 ly cho bò, dê; đóng bao 50 kg.' },
  { code: 'TAM-1-2', name: 'Tấm 1/2 (tấm lớn)', nameEn: 'Broken rice 1/2', category: 'BROKEN_RICE', saleUnit: 'TON', kgPerUnit: 1000, fat: null, starch: 76, moisture: 14, listPrice: 9_600_000, minStockKg: 30_000, shelfDays: 180, demand: 3, description: 'Tấm lớn, sạch cám, dùng nấu rượu, làm bột và thức ăn chăn nuôi.' },
  { code: 'TAM-3-4', name: 'Tấm 3/4 (tấm nhỏ)', nameEn: 'Broken rice 3/4', category: 'BROKEN_RICE', saleUnit: 'TON', kgPerUnit: 1000, fat: null, starch: 74, moisture: 14, listPrice: 9_000_000, minStockKg: 30_000, shelfDays: 180, demand: 3, description: 'Tấm nhỏ, giá tốt cho nhà máy thức ăn chăn nuôi.' },
  { code: 'GAO-IR504', name: 'Gạo IR 504', nameEn: 'IR 504 white rice', category: 'RICE', saleUnit: 'BAG_50KG', kgPerUnit: 50, fat: null, starch: 78, moisture: 14, listPrice: 12_800_000, minStockKg: 20_000, shelfDays: 180, demand: 2, description: 'Gạo thường hạt dài, đóng bao 50 kg.' },
  { code: 'GAO-OM18', name: 'Gạo OM 18', nameEn: 'OM 18 fragrant rice', category: 'RICE', saleUnit: 'BAG_50KG', kgPerUnit: 50, fat: null, starch: 77, moisture: 14, listPrice: 15_200_000, minStockKg: 20_000, shelfDays: 180, demand: 1.5, description: 'Gạo thơm nhẹ, dẻo, đóng bao 50 kg, có xuất khẩu.' },
  { code: 'TRAU-VIEN', name: 'Trấu ép viên', nameEn: 'Rice husk pellets', category: 'BY_PRODUCT', saleUnit: 'TON', kgPerUnit: 1000, fat: null, starch: null, moisture: 10, listPrice: 2_700_000, minStockKg: 20_000, shelfDays: 365, demand: 1, description: 'Chất đốt sinh khối cho lò sấy, lò hơi.' },
];

// Hệ số giá theo nhóm khách so với giá niêm yết
const GROUP_FACTOR: Record<PriceGroup, number> = {
  FACTORY: 0.92,
  DEALER_L1: 0.94,
  DEALER_L2: 0.97,
  RETAIL: 1,
};

const PROVINCES = ['Cần Thơ', 'Hậu Giang', 'Vĩnh Long', 'An Giang', 'Đồng Tháp', 'Sóc Trăng', 'Kiên Giang', 'Tiền Giang', 'Bến Tre', 'Bạc Liêu', 'Cà Mau', 'Long An', 'Đồng Nai', 'Bình Dương', 'TP. Hồ Chí Minh'];
const BRAND_WORDS = ['Hưng Phát', 'Tân Lộc', 'Phước Thịnh', 'Mỹ An', 'Thuận Thành', 'Kim Ngân', 'Đại Lợi', 'Hòa Bình', 'Minh Tâm', 'Phú Quý', 'An Khang', 'Vạn Lợi', 'Trường Sơn', 'Song Hậu', 'Bảy Núi', 'Cửu Long', 'Hoàng Gia', 'Tấn Tài', 'Sông Tiền', 'Ngọc Lan', 'Thanh Bình', 'Lộc Phát', 'Hai Lúa', 'Đồng Xanh', 'Hữu Nghị', 'Kênh Xáng', 'Bến Lức', 'Thới Lai', 'Cờ Đỏ', 'Vĩnh Thạnh'];

type CustomerSpec = { group: PriceGroup; count: number; prefix: string; limit: [number, number]; term: number; qtyT: [number, number] };
const CUSTOMER_SPECS: CustomerSpec[] = [
  { group: 'FACTORY', count: 5, prefix: 'Công ty TNHH Thức ăn Chăn nuôi', limit: [2_000_000_000, 5_000_000_000], term: 30, qtyT: [15, 45] },
  { group: 'DEALER_L1', count: 8, prefix: 'Đại lý cấp 1', limit: [600_000_000, 1_500_000_000], term: 30, qtyT: [8, 25] },
  { group: 'DEALER_L2', count: 10, prefix: 'Đại lý', limit: [150_000_000, 400_000_000], term: 15, qtyT: [3, 10] },
  { group: 'RETAIL', count: 7, prefix: 'Trại chăn nuôi', limit: [0, 50_000_000], term: 0, qtyT: [1, 4] },
];

// ─────────────────────────── Mô phỏng ───────────────────────────

async function main() {
  console.log('Xoá dữ liệu cũ...');
  await prisma.$executeRawUnsafe(`
    TRUNCATE app_settings, stock_adjustments, audit_logs, payment_allocations, payments, delivery_lines, deliveries, order_allocations, order_items,
             orders, quote_items, quotes, quote_requests, stock_movements, lots,
             price_list_items, customers, products, users
    RESTART IDENTITY CASCADE`);

  // 1) Người dùng: mỗi vai trò một tài khoản
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const users = [
    { id: 1, email: 'chu@phusa.test', fullName: 'Trần Văn Chủ', role: 'OWNER' as const },
    { id: 2, email: 'ketoan@phusa.test', fullName: 'Lê Thị Kế Toán', role: 'ACCOUNTANT' as const },
    { id: 3, email: 'kinhdoanh@phusa.test', fullName: 'Nguyễn Văn Kinh Doanh', role: 'SALES' as const },
    { id: 4, email: 'kho@phusa.test', fullName: 'Phạm Văn Kho', role: 'WAREHOUSE' as const },
  ];
  const [OWNER, ACCOUNTANT, SALES, WAREHOUSE] = [1, 2, 3, 4];

  // 2) Sản phẩm
  const products = PRODUCTS.map((p, i) => ({ id: i + 1, ...p, vatRate: vatRateOf(p.category) }));

  // 3) Bảng giá: 2 đợt (đầu kỳ và đổi giá theo vụ ~3 tháng trước)
  const priceChangeDate = addDays(startDate, 90);
  const priceRows: { productId: number; priceGroup: PriceGroup; pricePerTon: number; effectiveFrom: Date; note: string; createdById: number }[] = [];
  for (const p of products) {
    const seasonFactor = faker.number.float({ min: 0.93, max: 1.08 }); // giá vụ mới lên/xuống
    for (const group of Object.keys(GROUP_FACTOR) as PriceGroup[]) {
      const base = Math.round((p.listPrice * GROUP_FACTOR[group]) / 10_000) * 10_000;
      priceRows.push({ productId: p.id, priceGroup: group, pricePerTon: base, effectiveFrom: startDate, note: 'Giá đầu kỳ', createdById: OWNER });
      priceRows.push({ productId: p.id, priceGroup: group, pricePerTon: Math.round((base * seasonFactor) / 10_000) * 10_000, effectiveFrom: priceChangeDate, note: 'Điều chỉnh theo vụ', createdById: OWNER });
    }
  }
  /** Giá áp dụng tại một ngày = dòng có effectiveFrom lớn nhất <= ngày đó */
  function priceAt(productId: number, group: PriceGroup, date: Date) {
    return priceRows
      .filter((r) => r.productId === productId && r.priceGroup === group && r.effectiveFrom <= date)
      .sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime())[0].pricePerTon;
  }

  // 4) Khách hàng
  type Cust = { id: number; code: string; name: string; contactName: string; phone: string; email: string | null; taxCode: string | null; address: string; province: string; priceGroup: PriceGroup; creditLimit: number; paymentTermDays: number; createdAt: Date; spec: CustomerSpec };
  const customers: Cust[] = [];
  const brands = faker.helpers.shuffle([...BRAND_WORDS]);
  for (const spec of CUSTOMER_SPECS) {
    for (let k = 0; k < spec.count; k++) {
      const id = customers.length + 1;
      const province = faker.helpers.arrayElement(PROVINCES);
      const isCompany = spec.group === 'FACTORY' || spec.group === 'DEALER_L1';
      customers.push({
        id,
        code: `KH${String(id).padStart(4, '0')}`,
        name: `${spec.prefix} ${brands[id - 1]}`,
        contactName: faker.person.fullName(),
        phone: `09${faker.string.numeric(8)}`, // số giả
        email: isCompany ? `lienhe${id}@khachhang.test` : null,
        taxCode: isCompany ? `18${faker.string.numeric(8)}` : null,
        address: `${int(1, 300)} ${faker.helpers.arrayElement(['Quốc lộ 1A', 'Quốc lộ 91', 'Đường 3/2', 'Đường 30/4', 'Tỉnh lộ 923', 'Ấp Thới Bình', 'Ấp Phú Lợi'])}`,
        province,
        priceGroup: spec.group,
        creditLimit: Math.round(int(spec.limit[0], spec.limit[1]) / 10_000_000) * 10_000_000,
        paymentTermDays: spec.term,
        createdAt: addDays(startDate, -int(30, 400)),
        spec,
      });
    }
  }

  // 5) Mô phỏng từng ngày: nhập lô + nhận đơn + giao + thu tiền
  type LotSim = { id: number; code: string; productId: number; productionDate: Date; expiryDate: Date; fatPct: number | null; starchPct: number | null; moisturePct: number | null; receivedKg: number; onHandKg: number; reservedKg: number; receivedById: number; receivedAt: Date; note: string | null; holdBack?: boolean };
  type Mov = { lotId: number; type: 'RECEIPT' | 'RESERVE' | 'RELEASE' | 'ISSUE'; qtyKg: number; orderId?: number; deliveryId?: number; note?: string; createdById: number; createdAt: Date };
  const lots: LotSim[] = [];
  const movements: Mov[] = [];

  const orders: any[] = [];
  const orderItems: any[] = [];
  const allocations: any[] = [];
  const deliveries: any[] = [];
  const deliveryLines: any[] = [];
  const payments: any[] = [];
  const paymentAllocations: any[] = [];
  const quoteRequests: any[] = [];
  const quotes: any[] = [];
  const quoteItems: any[] = [];
  const audits: any[] = [];


  const totalDemand = products.reduce((s, p) => s + p.demand, 0);
  const DAILY_TONS = 30; // sản lượng bán trung bình mỗi ngày (tấn)

  function receiveLot(p: (typeof products)[number], date: Date, kg: number) {
    const id = lots.length + 1;
    const at = atHour(date, 7);
    const lot: LotSim = {
      id,
      // cùng định dạng với API: L-<mã SP>-<YYMMDD>-<id>
      code: `L-${p.code}-${date.getFullYear() % 100}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}-${String(id).padStart(4, '0')}`,
      productId: p.id,
      productionDate: date,
      expiryDate: addDays(date, p.shelfDays),
      fatPct: vary(p.fat, 1.2),
      starchPct: vary(p.starch, 1.5),
      moisturePct: vary(p.moisture, 0.6),
      receivedKg: kg,
      onHandKg: kg,
      reservedKg: 0,
      receivedById: WAREHOUSE,
      receivedAt: at,
      note: null,
    };
    lots.push(lot);
    movements.push({ lotId: id, type: 'RECEIPT', qtyKg: kg, note: 'Nhập lô sản xuất', createdById: WAREHOUSE, createdAt: at });
  }

  /** Giữ hàng FIFO: lấy từ lô sản xuất sớm nhất, còn hạn, còn hàng */
  function reserve(productId: number, wantKg: number, date: Date) {
    const picks: { lot: LotSim; kg: number }[] = [];
    let need = wantKg;
    for (const lot of lots) {
      if (need <= 0) break;
      if (lot.holdBack || lot.productId !== productId || lot.productionDate > date || lot.expiryDate < date) continue;
      const free = lot.onHandKg - lot.reservedKg;
      if (free <= 0) continue;
      const take = Math.min(free, need);
      picks.push({ lot, kg: take });
      need -= take;
    }
    return { picks, gotKg: wantKg - need };
  }

  // Nhập kho ban đầu (tồn đầu kỳ) để có hàng bán ngay ngày đầu
  for (const p of products) {
    const dailyKg = (DAILY_TONS * 1000 * p.demand) / totalDemand;
    receiveLot(p, addDays(startDate, -2), roundTo(dailyKg * 8, 1000));
  }

  // Hai lô tồn lâu (không đưa vào bán) để demo cảnh báo: một lô sắp hết hạn, một lô đã quá hạn
  const camXay = products.find((p) => p.code === 'CAM-XAY')!;
  receiveLot(camXay, addDays(today, -(camXay.shelfDays - 6)), 3_000); // còn 6 ngày là hết hạn
  Object.assign(lots[lots.length - 1], { holdBack: true, note: 'Khách trả lại do độ ẩm cao, chờ xử lý' });
  const camLau = products.find((p) => p.code === 'CAM-LAU')!;
  receiveLot(camLau, addDays(today, -(camLau.shelfDays + 5)), 1_200); // đã quá hạn 5 ngày
  Object.assign(lots[lots.length - 1], { holdBack: true, note: 'Hàng tồn góc kho, chờ kiểm kê huỷ' });

  for (let d = 0; d <= DAYS; d++) {
    const day = addDays(startDate, d);
    const isSunday = day.getDay() === 0;

    // 5a) Sản xuất: mỗi sản phẩm nhập lô định kỳ (trấu ép viên nhập thưa hơn → hay thiếu hàng)
    for (const p of products) {
      const every = p.code === 'TRAU-VIEN' ? 9 : 4;
      if ((d + p.id) % every !== 0 || isSunday) continue;
      const dailyKg = (DAILY_TONS * 1000 * p.demand) / totalDemand;
      receiveLot(p, day, roundTo(dailyKg * every * faker.number.float({ min: 0.9, max: 1.25 }), 1000));
    }
    if (isSunday) continue;

    // 5b) Đơn hàng trong ngày
    const ordersToday = int(1, 3);
    for (let n = 0; n < ordersToday; n++) {
      const cust = faker.helpers.weightedArrayElement(customers.map((c) => ({ value: c, weight: c.spec.group === 'FACTORY' ? 3 : c.spec.group === 'DEALER_L1' ? 2.5 : c.spec.group === 'DEALER_L2' ? 1.5 : 1 })));
      const orderId = orders.length + 1;
      const orderedAt = atHour(day, int(7, 16));
      const ageDays = DAYS - d; // đơn này cách hôm nay bao nhiêu ngày

      // Chọn 1–2 sản phẩm
      const chosen = faker.helpers.arrayElements(
        faker.helpers.shuffle(products.flatMap((p) => Array(Math.round(p.demand * 2)).fill(p))),
        chance(0.3) ? 2 : 1,
      );
      const uniqueChosen = [...new Map(chosen.map((p) => [p.id, p])).values()];

      const items: any[] = [];
      for (const p of uniqueChosen) {
        const step = p.kgPerUnit === 50 ? 500 : 1000; // bao 50 kg: bội 10 bao; còn lại bội 1 tấn
        const want = roundTo(faker.number.float({ min: cust.spec.qtyT[0], max: cust.spec.qtyT[1] }) * 1000, step);
        const { picks, gotKg } = reserve(p.id, want, day);
        if (gotKg < step) continue; // hết hàng → bỏ dòng này
        const qty = Math.floor(gotKg / step) * step;
        // cắt bớt phần lẻ ở lô cuối nếu phải làm tròn
        let remain = qty;
        const finalPicks = picks.map((pk) => { const kg = Math.min(pk.kg, remain); remain -= kg; return { lot: pk.lot, kg }; }).filter((pk) => pk.kg > 0);
        const price = priceAt(p.id, cust.priceGroup, day);
        items.push({ product: p, qty, price, picks: finalPicks });
      }
      if (items.length === 0) continue;

      // Trạng thái đơn tuỳ theo độ "cũ"
      let status: 'PENDING' | 'CONFIRMED' | 'DELIVERING' | 'COMPLETED' | 'CANCELLED';
      if (chance(0.04)) status = 'CANCELLED';
      else if (ageDays > 6) status = 'COMPLETED';
      else if (ageDays > 3) status = chance(0.5) ? 'COMPLETED' : 'DELIVERING';
      else if (ageDays > 1) status = 'CONFIRMED';
      else status = chance(0.5) ? 'PENDING' : 'CONFIRMED';

      const shippingFee = cust.priceGroup === 'RETAIL' ? 0 : chance(0.4) ? int(5, 30) * 100_000 : 0;
      const confirmedAt = status === 'PENDING' ? null : new Date(orderedAt.getTime() + int(10, 120) * 60_000);
      const order: any = {
        id: orderId, code: docCode('DH', day, orderId), customerId: cust.id, quoteId: null, status,
        deliveryAddress: `${cust.address}, ${cust.province}`,
        shippingFee, totalAmount: 0, paidAmount: 0,
        orderedAt, confirmedAt, completedAt: null, dueDate: null,
        creditApprovedById: null, creditApprovedAt: null,
        cancelReason: status === 'CANCELLED' ? faker.helpers.arrayElement(['Khách đổi kế hoạch nhập hàng', 'Khách chưa thu xếp được xe', 'Sai quy cách sản phẩm']) : null,
        note: null, createdById: SALES, createdAt: orderedAt,
      };
      orders.push(order);

      // Đơn lớn của nhà máy thì có báo giá trước
      if (cust.priceGroup === 'FACTORY' || chance(0.25)) {
        const quoteId = quotes.length + 1;
        const qDate = addDays(orderedAt, -int(1, 3));
        let qSub = 0;
        let qVat = 0;
        for (const it of items) {
          const amt = amountOf(it.qty, it.price);
          const vat = vatOf(amt, it.product.vatRate);
          qSub += amt;
          qVat += vat;
          quoteItems.push({ quoteId, productId: it.product.id, quantityKg: it.qty, pricePerTon: it.price, lineAmount: amt, vatRate: it.product.vatRate, vatAmount: vat });
        }
        quotes.push({ id: quoteId, code: docCode('BG', qDate, quoteId), customerId: cust.id, quoteRequestId: null, status: 'ACCEPTED', validUntil: addDays(startOfDay(qDate), 7), deliveryAddress: order.deliveryAddress, subtotalAmount: qSub, vatAmount: qVat, shippingFee, totalAmount: qSub + qVat + shippingFee, note: null, createdById: SALES, createdAt: qDate });
        order.quoteId = quoteId;
      }

      // Dòng đơn + giữ hàng
      const itemRows: any[] = [];
      for (const it of items) {
        const itemId = orderItems.length + 1;
        const amt = amountOf(it.qty, it.price);
        const row: any = { id: itemId, orderId, productId: it.product.id, quantityKg: it.qty, deliveredKg: 0, pricePerTon: it.price, lineAmount: amt, vatRate: it.product.vatRate, vatAmount: vatOf(amt, it.product.vatRate) };
        orderItems.push(row);
        itemRows.push({ row, picks: it.picks });
        if (status === 'PENDING') continue; // chưa xác nhận → chưa giữ hàng
        for (const pk of it.picks) {
          allocations.push({ orderItemId: itemId, lotId: pk.lot.id, reservedKg: pk.kg, _lot: pk.lot });
          pk.lot.reservedKg += pk.kg;
          movements.push({ lotId: pk.lot.id, type: 'RESERVE', qtyKg: pk.kg, orderId, note: `Giữ hàng cho ${order.code}`, createdById: SALES, createdAt: confirmedAt! });
        }
      }
      if (status !== 'PENDING') {
        audits.push({ userId: SALES, action: 'ORDER_CONFIRM', entityType: 'Order', entityId: String(orderId), detail: { code: order.code }, createdAt: confirmedAt });
      }

      // Đơn huỷ: bỏ giữ hàng
      if (status === 'CANCELLED') {
        const cancelAt = new Date(confirmedAt!.getTime() + int(1, 24) * 3_600_000);
        for (const a of allocations.filter((a) => itemRows.some((ir) => ir.row.id === a.orderItemId))) {
          a._lot.reservedKg -= a.reservedKg;
          movements.push({ lotId: a.lotId, type: 'RELEASE', qtyKg: a.reservedKg, orderId, note: `Huỷ ${order.code}`, createdById: SALES, createdAt: cancelAt });
          a.reservedKg = 0;
        }
        audits.push({ userId: SALES, action: 'ORDER_CANCEL', entityType: 'Order', entityId: String(orderId), detail: { reason: order.cancelReason }, createdAt: cancelAt });
      }

      // Giao hàng: chia chuyến xe tối đa ~30 tấn; khối lượng cân lệch nhẹ so với giữ
      if (status === 'COMPLETED' || status === 'DELIVERING') {
        const myAllocs = allocations.filter((a) => itemRows.some((ir) => ir.row.id === a.orderItemId));
        // Gom việc cần giao theo (dòng đơn, lô), rồi xếp lên xe
        const jobs = myAllocs.map((a) => ({ a, left: a.reservedKg }));
        const truckCap = 30_000;
        let tripDay = addDays(day, int(0, 2));
        const isPartial = status === 'DELIVERING';
        let trip = 0;
        while (jobs.some((j) => j.left > 0)) {
          trip++;
          if (isPartial && trip > 1) break; // đang giao: mới đi 1 chuyến
          const deliveryId = deliveries.length + 1;
          const weighedAt = atHour(tripDay, int(7, 17));
          let net = 0;
          const lines: any[] = [];
          for (const j of jobs) {
            if (j.left <= 0 || net >= truckCap) continue;
            const planned = Math.min(j.left, truckCap - net);
            // Cân thực tế: hụt 0–0,3% so với kế hoạch (hao hụt, bao bì)
            const actual = planned - Math.round(planned * faker.number.float({ min: 0, max: 0.003 }));
            lines.push({ deliveryId, orderItemId: j.a.orderItemId, lotId: j.a.lotId, qtyKg: actual });
            // Xuất kho: giảm tồn và giảm giữ theo số cân thực tế
            j.a._lot.onHandKg -= actual;
            j.a._lot.reservedKg -= actual;
            j.a.reservedKg -= actual;
            j.left -= planned; // phần chênh (planned - actual) sẽ được bỏ giữ khi hoàn tất
            orderItems[j.a.orderItemId - 1].deliveredKg += actual;
            movements.push({ lotId: j.a.lotId, type: 'ISSUE', qtyKg: actual, orderId, deliveryId, note: `Xuất giao ${order.code}`, createdById: WAREHOUSE, createdAt: weighedAt });
            net += actual;
          }
          const tare = int(8_000, 15_000);
          deliveries.push({ id: deliveryId, code: docCode('PG', tripDay, deliveryId), orderId, vehiclePlate: `${faker.helpers.arrayElement(['65C', '65H', '95C', '64C', '66C', '83C', '68C'])}-${faker.string.numeric(3)}.${faker.string.numeric(2)}`, driverName: faker.person.fullName(), grossKg: tare + net, tareKg: tare, netKg: net, weighedAt, note: null, createdById: WAREHOUSE, createdAt: weighedAt });
          deliveryLines.push(...lines);
          if (jobs.some((j) => j.left > 0)) tripDay = addDays(tripDay, chance(0.5) ? 0 : 1);
        }

        if (status === 'COMPLETED') {
          const completedAt = atHour(tripDay, 18);
          // Bỏ giữ phần chênh còn lại sau khi cân
          for (const a of myAllocs) {
            if (a.reservedKg > 0) {
              a._lot.reservedKg -= a.reservedKg;
              movements.push({ lotId: a.lotId, type: 'RELEASE', qtyKg: a.reservedKg, orderId, note: `Bỏ giữ phần chênh cân ${order.code}`, createdById: WAREHOUSE, createdAt: completedAt });
              a.reservedKg = 0;
            }
          }
          // Chốt tiền theo khối lượng cân thực tế
          for (const ir of itemRows) {
            ir.row.lineAmount = amountOf(ir.row.deliveredKg, ir.row.pricePerTon);
            ir.row.vatAmount = vatOf(ir.row.lineAmount, ir.row.vatRate);
          }
          order.completedAt = completedAt;
          order.dueDate = addDays(startOfDay(completedAt), cust.paymentTermDays);
          audits.push({ userId: WAREHOUSE, action: 'ORDER_COMPLETE', entityType: 'Order', entityId: String(orderId), detail: { code: order.code }, createdAt: completedAt });
        }
      }

      order.subtotalAmount = itemRows.reduce((s, ir) => s + ir.row.lineAmount, 0);
      order.vatAmount = itemRows.reduce((s, ir) => s + ir.row.vatAmount, 0);
      order.totalAmount = order.subtotalAmount + order.vatAmount + shippingFee;
      if (order.quoteId === null) delete order.quoteId;
    }
  }

  // 6) Thanh toán cho các đơn đã hoàn tất.
  // Bước 1: quyết định mỗi đơn được trả bao nhiêu, vào ngày nào (các "khoản trả").
  type Part = { orderId: number; customerId: number; amount: number; paidAt: Date; method: 'CASH' | 'BANK_TRANSFER' };
  const parts: Part[] = [];
  for (const o of orders) {
    if (o.status !== 'COMPLETED' || o.completedAt > today) continue;
    const cust = customers[o.customerId - 1];
    const due: Date = o.dueDate;
    const overdue = due < today;
    // Xác suất: đơn quá hạn gần như đã trả đủ; vài khách chậm trả để báo cáo có công nợ quá hạn
    // (nợ quá hạn khoảng 15–20% tổng nợ, phần lớn nợ còn lại là đơn chưa tới hạn)
    let ratio: number;
    const r = faker.number.float({ min: 0, max: 1 });
    if (cust.paymentTermDays === 0) ratio = 1; // khách lẻ trả ngay khi giao
    else if (overdue) ratio = r < OVERDUE_PAID_FULL ? 1 : r < OVERDUE_PAID_PART ? faker.number.float({ min: 0.3, max: 0.8 }) : 0;
    else ratio = r < 0.35 ? 1 : r < 0.65 ? faker.number.float({ min: 0.3, max: 0.7 }) : 0;

    // Trả đủ thì đúng bằng tổng đơn; trả một phần thì làm tròn XUỐNG nghìn đồng (không bao giờ trả dư)
    const toPay = ratio === 1 ? o.totalAmount : Math.floor((o.totalAmount * ratio) / 1000) * 1000;
    if (toPay <= 0) continue;
    const count = toPay === o.totalAmount && chance(0.6) ? 1 : chance(0.5) ? 2 : 1;
    let paid = 0;
    for (let i = 0; i < count; i++) {
      const amount = i === count - 1 ? toPay - paid : Math.round(toPay / count / 1000) * 1000;
      const latest = due < today ? due : today;
      const span = Math.max(0, Math.round((latest.getTime() - startOfDay(o.completedAt).getTime()) / DAY_MS));
      let paidAt = atHour(addDays(startOfDay(o.completedAt), Math.min(span, int(0, span) + i)), int(8, 16));
      // Trả ngay trong ngày giao xong: phiếu thu phải SAU giờ hoàn tất đơn (18h)
      if (paidAt <= o.completedAt) paidAt = new Date(o.completedAt.getTime() + (30 + i * 15) * 60_000);
      if (paidAt > new Date()) continue;
      const method = cust.paymentTermDays === 0 && chance(0.6) ? 'CASH' : 'BANK_TRANSFER';
      parts.push({ orderId: o.id, customerId: o.customerId, amount, paidAt, method });
      paid += amount;
    }
    o.paidAmount = paid;
  }

  // Bước 2: gom các khoản của cùng khách, cùng hình thức, cùng tuần thành MỘT phiếu thu gạch nhiều đơn
  // (giống thực tế: đại lý chuyển một lần cho mấy đơn). Ngày phiếu = ngày muộn nhất trong nhóm.
  const groups = new Map<string, Part[]>();
  for (const pt of parts) {
    const week = Math.floor((startOfDay(pt.paidAt).getTime() - startDate.getTime()) / DAY_MS / 7);
    const key = `${pt.customerId}|${pt.method}|${week}`;
    groups.set(key, [...(groups.get(key) ?? []), pt]);
  }
  const receipts = [...groups.values()]
    .map((g) => ({ g, paidAt: new Date(Math.max(...g.map((pt) => pt.paidAt.getTime()))) }))
    .sort((a, b) => a.paidAt.getTime() - b.paidAt.getTime());
  for (const { g, paidAt } of receipts) {
    const id = payments.length + 1;
    const byOrder = new Map<number, number>();
    for (const pt of g) byOrder.set(pt.orderId, (byOrder.get(pt.orderId) ?? 0) + pt.amount);
    const amount = g.reduce((s, pt) => s + pt.amount, 0);
    const method = g[0].method;
    payments.push({ id, code: docCode('PT', paidAt, id), customerId: g[0].customerId, amount, method, reference: method === 'BANK_TRANSFER' ? `FT${faker.string.numeric(10)}` : null, paidAt, note: byOrder.size > 1 ? `Thanh toán ${byOrder.size} đơn` : null, createdById: ACCOUNTANT, createdAt: paidAt });
    for (const [orderId, amt] of byOrder) paymentAllocations.push({ paymentId: id, orderId, amount: amt });
    audits.push({ userId: ACCOUNTANT, action: 'PAYMENT_CREATE', entityType: 'Customer', entityId: String(g[0].customerId), detail: { code: docCode('PT', paidAt, id), amount, orders: byOrder.size }, createdAt: paidAt });
  }

  // 7) Một đơn đang chờ do vượt hạn mức đã được Chủ duyệt (minh hoạ duyệt vượt)
  const bigOpen = orders.find((o) => o.status === 'CONFIRMED');
  if (bigOpen) {
    bigOpen.creditApprovedById = OWNER;
    bigOpen.creditApprovedAt = bigOpen.confirmedAt;
    bigOpen.note = 'Vượt hạn mức công nợ, Chủ đã duyệt';
    audits.push({ userId: OWNER, action: 'CREDIT_OVERRIDE', entityType: 'Order', entityId: String(bigOpen.id), detail: { code: bigOpen.code }, createdAt: bigOpen.confirmedAt });
  }

  // 8) Yêu cầu báo giá từ web (vài cái mới chưa xử lý để demo) + vài báo giá đang mở
  for (let i = 0; i < 18; i++) {
    const createdAt = atHour(addDays(today, -int(1, 40)), int(6, 21));
    const p = faker.helpers.arrayElement(products);
    const isNew = i < 4;
    const known = !isNew && chance(0.6) ? faker.helpers.arrayElement(customers) : null;
    const reqId = quoteRequests.length + 1;
    quoteRequests.push({
      id: reqId,
      contactName: known?.contactName ?? faker.person.fullName(),
      companyName: known?.name ?? (chance(0.5) ? `Trại ${faker.helpers.arrayElement(['heo', 'gà', 'vịt', 'bò', 'cá'])} ${faker.person.lastName()}` : null),
      phone: known?.phone ?? `09${faker.string.numeric(8)}`,
      email: null,
      productId: p.id,
      quantityKg: int(2, 30) * 1000,
      deliveryAddress: faker.helpers.arrayElement(PROVINCES),
      message: faker.helpers.arrayElement(['Cho tôi xin giá giao tận nơi.', 'Lấy hàng đều hàng tháng, xin giá tốt.', 'Cần xem chỉ tiêu độ béo của lô mới.', null]),
      status: isNew ? 'NEW' : known ? 'QUOTED' : chance(0.5) ? 'REJECTED' : 'NEW',
      customerId: known?.id ?? null,
      createdAt,
    });
    if (known && !isNew) {
      const quoteId = quotes.length + 1;
      const price = priceAt(p.id, known.priceGroup, createdAt);
      const qty = quoteRequests[reqId - 1].quantityKg;
      const st = faker.helpers.arrayElement(['DRAFT', 'SENT', 'SENT', 'REJECTED', 'EXPIRED']);
      const amt = amountOf(qty, price);
      const vat = vatOf(amt, p.vatRate);
      quotes.push({ id: quoteId, code: docCode('BG', createdAt, quoteId), customerId: known.id, quoteRequestId: reqId, status: st, validUntil: addDays(startOfDay(createdAt), 7), deliveryAddress: `${known.address}, ${known.province}`, subtotalAmount: amt, vatAmount: vat, shippingFee: 0, totalAmount: amt + vat, note: null, createdById: SALES, createdAt: addDays(createdAt, 0.1) });
      quoteItems.push({ quoteId, productId: p.id, quantityKg: qty, pricePerTon: price, lineAmount: amt, vatRate: p.vatRate, vatAmount: vat });
    }
  }

  // ─────────── Ghi vào CSDL ───────────
  console.log('Ghi dữ liệu...');
  await prisma.user.createMany({ data: users.map((u) => ({ ...u, passwordHash })) });
  await prisma.product.createMany({
    data: products.map((p) => ({
      id: p.id, code: p.code, slug: p.code.toLowerCase(), name: p.name, nameEn: p.nameEn, category: p.category,
      description: p.description, saleUnit: p.saleUnit, kgPerUnit: p.kgPerUnit, fatPct: p.fat, starchPct: p.starch,
      moisturePct: p.moisture, listPricePerTon: p.listPrice, vatRate: p.vatRate, minStockKg: p.minStockKg,
    })),
  });
  await prisma.priceListItem.createMany({ data: priceRows.map((r) => ({ ...r, effectiveFrom: dateOnly(r.effectiveFrom) })) });
  await prisma.customer.createMany({ data: customers.map(({ spec, ...c }) => c) });
  await prisma.lot.createMany({
    data: lots.map(({ holdBack, ...l }) => ({ ...l, productionDate: dateOnly(l.productionDate), expiryDate: dateOnly(l.expiryDate) })),
  });
  await prisma.quoteRequest.createMany({ data: quoteRequests });
  await prisma.quote.createMany({ data: quotes.map((q) => ({ ...q, validUntil: dateOnly(q.validUntil) })) });
  await prisma.quoteItem.createMany({ data: quoteItems });
  await prisma.order.createMany({ data: orders.map((o) => ({ ...o, dueDate: dateOnly(o.dueDate) })) });
  await prisma.orderItem.createMany({ data: orderItems });
  await prisma.orderAllocation.createMany({ data: allocations.map(({ _lot, ...a }) => a) });
  await prisma.delivery.createMany({ data: deliveries });
  await prisma.deliveryLine.createMany({ data: deliveryLines });
  await prisma.stockMovement.createMany({ data: movements }); // sau đơn và phiếu giao vì có khoá ngoại tới hai bảng này
  await prisma.payment.createMany({ data: payments });
  await prisma.paymentAllocation.createMany({ data: paymentAllocations });
  await prisma.auditLog.createMany({ data: audits });

  // Vì đã tự gán id, cần đẩy sequence lên để bản ghi tạo sau không trùng id
  for (const table of ['users', 'products', 'customers', 'lots', 'quote_requests', 'quotes', 'orders', 'order_items', 'deliveries', 'payments']) {
    await prisma.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), (SELECT MAX(id) FROM ${table}))`);
  }

  // Tóm tắt
  const completed = orders.filter((o) => o.status === 'COMPLETED');
  const debt = completed.reduce((s, o) => s + o.totalAmount - o.paidAmount, 0);
  const overdueDebt = completed.filter((o) => o.dueDate < today).reduce((s, o) => s + o.totalAmount - o.paidAmount, 0);
  console.log(`Xong: ${users.length} tài khoản, ${products.length} sản phẩm, ${customers.length} khách, ${lots.length} lô, ${orders.length} đơn (${completed.length} hoàn tất), ${deliveries.length} chuyến giao, ${payments.length} phiếu thu (${payments.filter((p) => p.note).length} phiếu gạch nhiều đơn).`);
  console.log(`Công nợ hiện tại: ${debt.toLocaleString('vi-VN')} đ, trong đó quá hạn: ${overdueDebt.toLocaleString('vi-VN')} đ (${Math.round((overdueDebt / debt) * 100)}%).`);
  console.log(`Đăng nhập demo: chu@ / ketoan@ / kinhdoanh@ / kho@phusa.test, mật khẩu ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
