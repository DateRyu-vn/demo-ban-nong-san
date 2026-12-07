/**
 * KIỂM THỬ TÍCH HỢP trên PostgreSQL thật (CSDL nongsan_phusa_test), không giả lập.
 * Chạy: npm run test:int
 *
 * Trọng tâm: các thao tác ĐỒNG THỜI (nhiều request cùng lúc) không làm sai tồn kho, công nợ, tiền.
 */
import { ConflictException } from '@nestjs/common';
import { PriceGroup, Prisma } from '@prisma/client';
import { AuthUser } from '../src/auth/auth.types';
import { DebtService } from '../src/customers/debt.service';
import { InventoryService } from '../src/inventory/inventory.service';
import { PricingService } from '../src/pricing/pricing.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { FulfillmentService } from '../src/sales/fulfillment.service';
import { LinePricingService } from '../src/sales/line-pricing.service';
import { OrdersService } from '../src/sales/orders.service';
import { PaymentsService } from '../src/sales/payments.service';
import { StockReservationService } from '../src/sales/stock-reservation.service';
import { SettingsService } from '../src/settings/settings.service';

const prisma = new PrismaService();
const settings = new SettingsService(prisma);
const debt = new DebtService(prisma);
const reservation = new StockReservationService();
const orders = new OrdersService(prisma, new LinePricingService(prisma, new PricingService(prisma)), reservation, debt, settings);
const fulfillment = new FulfillmentService(prisma, reservation);
const payments = new PaymentsService(prisma);
const inventory = new InventoryService(prisma, settings);

const OWNER: AuthUser = { id: 1, email: 'chu@test', fullName: 'Chủ', role: 'OWNER' };
const SALES: AuthUser = { id: 2, email: 'kd@test', fullName: 'Kinh doanh', role: 'SALES' };
const WAREHOUSE: AuthUser = { id: 3, email: 'kho@test', fullName: 'Kho', role: 'WAREHOUSE' };
const ACCOUNTANT: AuthUser = { id: 4, email: 'kt@test', fullName: 'Kế toán', role: 'ACCOUNTANT' };

const PRICE = 6_000_000; // đ/tấn

// ─────────── Dữ liệu mẫu ───────────

async function resetDb() {
  await prisma.$executeRawUnsafe(`
    TRUNCATE app_settings, stock_adjustments, audit_logs, payment_allocations, payments, delivery_lines, deliveries,
             order_allocations, order_items, orders, quote_items, quotes, quote_requests,
             stock_movements, lots, price_list_items, customers, products, users
    RESTART IDENTITY CASCADE`);
  await prisma.user.createMany({
    data: [OWNER, SALES, WAREHOUSE, ACCOUNTANT].map((u) => ({ ...u, passwordHash: 'x' })),
  });
  await prisma.product.create({
    data: { id: 1, code: 'CAM', slug: 'cam', name: 'Cám lau', category: 'RICE_BRAN', saleUnit: 'TON', kgPerUnit: 1, listPricePerTon: PRICE },
  });
}

async function makeCustomer(creditLimit = 10_000_000_000, paymentTermDays = 30) {
  const n = (await prisma.customer.count()) + 1;
  return prisma.customer.create({
    data: { code: `KH${n}`, name: `Khách ${n}`, phone: `090000${String(n).padStart(4, '0')}`, priceGroup: PriceGroup.RETAIL, creditLimit, paymentTermDays },
  });
}

async function makeLot(kg: number, productionDate: string, expiryDate?: string) {
  const n = (await prisma.lot.count()) + 1;
  const lot = await prisma.lot.create({
    data: {
      code: `L${n}`,
      productId: 1,
      productionDate: new Date(`${productionDate}T00:00:00Z`),
      expiryDate: expiryDate ? new Date(`${expiryDate}T00:00:00Z`) : null,
      receivedKg: kg,
      onHandKg: kg,
    },
  });
  await prisma.stockMovement.create({ data: { lotId: lot.id, type: 'RECEIPT', qtyKg: kg } });
  return lot;
}

async function makeOrder(customerId: number, kg: number) {
  return orders.create({ customerId, items: [{ productId: 1, quantityKg: kg, pricePerTon: PRICE }] }, SALES.id);
}

/** Bất biến của sổ kho: tồn mỗi lô = cộng dồn lịch sử; phần giữ = tổng phân bổ còn lại */
async function expectLedgerConsistent() {
  const broken = await prisma.$queryRaw<{ id: number }[]>`
    SELECT l.id FROM lots l
    WHERE l.on_hand_kg <> (SELECT COALESCE(SUM(CASE type WHEN 'RECEIPT' THEN qty_kg WHEN 'ISSUE' THEN -qty_kg
                                                         WHEN 'ADJUST' THEN qty_kg ELSE 0 END), 0)
                           FROM stock_movements m WHERE m.lot_id = l.id)
       OR l.reserved_kg <> (SELECT COALESCE(SUM(reserved_kg), 0) FROM order_allocations a WHERE a.lot_id = l.id)`;
  expect(broken).toEqual([]);
}

/** Bất biến của sổ thu tiền: đã trả của đơn = tổng phân bổ vào đơn; tiền phiếu thu = tổng phân bổ của phiếu */
async function expectPaymentsConsistent() {
  const broken = await prisma.$queryRaw<{ kind: string; id: number }[]>`
    SELECT 'order' AS kind, o.id FROM orders o
    WHERE o.paid_amount <> (SELECT COALESCE(SUM(amount), 0) FROM payment_allocations a WHERE a.order_id = o.id)
    UNION ALL
    SELECT 'payment', p.id FROM payments p
    WHERE p.amount <> (SELECT COALESCE(SUM(amount), 0) FROM payment_allocations a WHERE a.payment_id = p.id)`;
  expect(broken).toEqual([]);
}

beforeAll(() => prisma.$connect());
afterAll(() => prisma.$disconnect());
beforeEach(resetDb);

// ─────────── Chống xuất quá tồn ───────────

describe('Chống xuất quá tồn khi đặt hàng đồng thời', () => {
  it('20 yêu cầu cùng lúc, mỗi yêu cầu 1 tấn, tranh 5 tấn → đúng 5 yêu cầu được chấp nhận', async () => {
    const lot = await makeLot(5_000, '2026-11-01');
    const created = [];
    for (let i = 0; i < 20; i++) created.push(await makeOrder((await makeCustomer()).id, 1_000));

    // Bắn 20 lệnh xác nhận CÙNG LÚC
    const results = await Promise.allSettled(created.map((o) => orders.confirm(o.id, SALES)));

    const ok = results.filter((r) => r.status === 'fulfilled');
    const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    expect(ok).toHaveLength(5);
    expect(failed).toHaveLength(15);
    for (const f of failed) {
      expect(f.reason).toBeInstanceOf(ConflictException);
      expect(f.reason.getResponse().message).toBe('Không đủ hàng để giữ cho đơn');
    }

    const after = await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } });
    expect(after).toMatchObject({ onHandKg: 5_000, reservedKg: 5_000 }); // giữ đúng 5 tấn, không hơn
    expect(await prisma.order.count({ where: { status: 'CONFIRMED' } })).toBe(5);
    expect(await prisma.order.count({ where: { status: 'PENDING' } })).toBe(15); // đơn thiếu hàng vẫn chờ, không bị hỏng
    await expectLedgerConsistent();
  });

  it('số lẻ: 20 yêu cầu × 700 kg tranh 5 tấn → 7 được chấp nhận, còn trống 100 kg', async () => {
    const lot = await makeLot(5_000, '2026-11-01');
    const created = [];
    for (let i = 0; i < 20; i++) created.push(await makeOrder((await makeCustomer()).id, 700));

    const results = await Promise.allSettled(created.map((o) => orders.confirm(o.id, SALES)));

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(7);
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).toMatchObject({ reservedKg: 4_900 });
    await expectLedgerConsistent();
  });

  it('bấm xác nhận cùng một đơn 5 lần cùng lúc → chỉ giữ hàng một lần', async () => {
    const lot = await makeLot(5_000, '2026-11-01');
    const order = await makeOrder((await makeCustomer()).id, 1_000);

    const results = await Promise.allSettled(Array.from({ length: 5 }, () => orders.confirm(order.id, SALES)));

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).toMatchObject({ reservedKg: 1_000 });
  });

  it('giữ hàng theo FIFO: lô sản xuất sớm được lấy trước, một dòng có thể lấy từ nhiều lô', async () => {
    const newer = await makeLot(5_000, '2026-11-20');
    const older = await makeLot(2_000, '2026-11-01');
    const order = await makeOrder((await makeCustomer()).id, 3_000);

    const { allocations } = await orders.confirm(order.id, SALES);

    expect(allocations.map((a) => [a.lotId, a.kg])).toEqual([
      [older.id, 2_000],
      [newer.id, 1_000],
    ]);
  });

  it('cài đặt "chặn bán lô quá hạn": bật thì bỏ qua lô quá hạn, tắt thì được dùng', async () => {
    await makeLot(1_000, '2026-01-01', '2026-02-01'); // đã quá hạn
    const customer = await makeCustomer();

    const o1 = await makeOrder(customer.id, 1_000);
    await expect(orders.confirm(o1.id, SALES)).rejects.toThrow(ConflictException); // mặc định: bật chặn

    await settings.update({ blockExpiredLots: false }, OWNER.id);
    await expect(orders.confirm(o1.id, SALES)).resolves.toMatchObject({ status: 'CONFIRMED' });
  });

  it('huỷ đơn đã xác nhận → trả lại hàng đã giữ', async () => {
    const lot = await makeLot(5_000, '2026-11-01');
    const order = await makeOrder((await makeCustomer()).id, 3_000);
    await orders.confirm(order.id, SALES);

    await orders.cancel(order.id, 'Khách đổi kế hoạch', SALES.id);

    expect(await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).toMatchObject({ onHandKg: 5_000, reservedKg: 0 });
    await expectLedgerConsistent();
  });
});

// ─────────── Hạn mức công nợ ───────────

describe('Hạn mức công nợ', () => {
  it('hai đơn cùng khách xác nhận cùng lúc, mỗi đơn 60% hạn mức → chỉ một đơn lọt', async () => {
    await makeLot(100_000, '2026-11-01');
    const customer = await makeCustomer(100_000_000); // hạn mức 100 triệu
    const a = await makeOrder(customer.id, 10_000); // 10 tấn × 6 triệu = 60 triệu
    const b = await makeOrder(customer.id, 10_000);

    const results = await Promise.allSettled([orders.confirm(a.id, SALES), orders.confirm(b.id, SALES)]);

    const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    expect(failed).toHaveLength(1);
    expect(failed[0].reason.getResponse().message).toBe('Đơn vượt hạn mức công nợ của khách, cần Chủ duyệt');
  });

  it('Chủ duyệt vượt hạn mức → đơn được xác nhận và ghi người duyệt', async () => {
    await makeLot(100_000, '2026-11-01');
    const customer = await makeCustomer(10_000_000);
    const order = await makeOrder(customer.id, 10_000); // 60 triệu > 10 triệu

    await expect(orders.confirm(order.id, SALES, true)).rejects.toThrow('Chỉ Chủ được duyệt vượt hạn mức');
    const confirmed = await orders.confirm(order.id, OWNER, true);

    expect(confirmed.creditApprovedById).toBe(OWNER.id);
    expect(await prisma.auditLog.count({ where: { action: 'CREDIT_OVERRIDE' } })).toBe(1);
  });
});

// ─────────── Giao, cân, hoàn tất, thu tiền ───────────

describe('Giao hàng theo cân → hoàn tất → thanh toán', () => {
  async function confirmedOrder(kg: number, paymentTermDays = 30) {
    const older = await makeLot(2_000, '2026-11-01');
    const newer = await makeLot(5_000, '2026-11-20');
    const customer = await makeCustomer(10_000_000_000, paymentTermDays);
    const order = await makeOrder(customer.id, kg);
    await orders.confirm(order.id, SALES);
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: order.id } });
    return { order, item, older, newer, customer };
  }

  /** Đơn đã giao đủ và hoàn tất (giá 6.000.000 đ/tấn, không thuế) */
  async function completedOrder(kg: number) {
    const r = await confirmedOrder(kg);
    await fulfillment.createDelivery(
      r.order.id,
      { vehiclePlate: '65C-123.45', grossKg: 13_000 + kg, tareKg: 13_000, lines: [{ orderItemId: r.item.id, qtyKg: kg }] },
      WAREHOUSE.id,
    );
    await fulfillment.complete(r.order.id, WAREHOUSE.id);
    return r;
  }

  it('cân dư 10 kg: xuất từ lô đã giữ, phần dư lấy thêm ở cùng lô; hoàn tất tính tiền theo cân', async () => {
    const { order, item, older, newer } = await confirmedOrder(3_000);

    // Xe cân cả hàng 16.010 kg, xe rỗng 13.000 kg → hàng 3.010 kg
    await fulfillment.createDelivery(
      order.id,
      { vehiclePlate: '65C-123.45', grossKg: 16_010, tareKg: 13_000, lines: [{ orderItemId: item.id, qtyKg: 3_010 }] },
      WAREHOUSE.id,
    );
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: older.id } })).toMatchObject({ onHandKg: 0, reservedKg: 0 });
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: newer.id } })).toMatchObject({ onHandKg: 3_990, reservedKg: 0 });

    const completed = await fulfillment.complete(order.id, WAREHOUSE.id);
    // 3.010 kg × 6.000.000 đ/tấn = 18.060.000 đ (đặt 3.000 kg là 18.000.000 đ)
    expect(completed.totalAmount.toString()).toBe('18060000');
    expect(completed.status).toBe('COMPLETED');
    await expectLedgerConsistent();
  });

  it('cân thiếu: hoàn tất thì trả lại phần còn giữ và tính tiền theo số thực giao', async () => {
    const { order, item, newer } = await confirmedOrder(3_000);
    await fulfillment.createDelivery(
      order.id,
      { vehiclePlate: '65C-123.45', grossKg: 15_980, tareKg: 13_000, lines: [{ orderItemId: item.id, qtyKg: 2_980 }] },
      WAREHOUSE.id,
    );
    const completed = await fulfillment.complete(order.id, WAREHOUSE.id);

    expect(completed.totalAmount.toString()).toBe('17880000');
    expect(await prisma.lot.findUniqueOrThrow({ where: { id: newer.id } })).toMatchObject({ onHandKg: 4_020, reservedKg: 0 });
    expect(await prisma.stockMovement.count({ where: { type: 'RELEASE' } })).toBe(1);
    await expectLedgerConsistent();
  });

  it('tổng các dòng phải bằng khối lượng trên cân', async () => {
    const { order, item } = await confirmedOrder(3_000);
    await expect(
      fulfillment.createDelivery(
        order.id,
        { vehiclePlate: '65C-123.45', grossKg: 16_000, tareKg: 13_000, lines: [{ orderItemId: item.id, qtyKg: 2_000 }] },
        WAREHOUSE.id,
      ),
    ).rejects.toThrow('phải bằng khối lượng hàng trên cân');
  });

  it('VAT: dòng đơn chép thuế suất lúc tạo; đổi thuế suất sản phẩm không ảnh hưởng đơn cũ; hoàn tất tính lại thuế theo cân', async () => {
    await prisma.product.update({ where: { id: 1 }, data: { vatRate: 5 } });
    const { order, item } = await confirmedOrder(3_000);
    // Đặt 3.000 kg: tiền hàng 18.000.000 đ, thuế 5% = 900.000 đ
    expect(item).toMatchObject({ vatRate: 5 });
    expect(item.vatAmount.toString()).toBe('900000');
    const created = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect([created.subtotalAmount, created.vatAmount, created.totalAmount].map(String)).toEqual(['18000000', '900000', '18900000']);

    // Sản phẩm đổi sang 10% sau khi đã tạo đơn → đơn vẫn giữ 5%
    await prisma.product.update({ where: { id: 1 }, data: { vatRate: 10 } });
    await fulfillment.createDelivery(
      order.id,
      { vehiclePlate: '65C-123.45', grossKg: 15_990, tareKg: 13_000, lines: [{ orderItemId: item.id, qtyKg: 2_990 }] },
      WAREHOUSE.id,
    );
    const done = await fulfillment.complete(order.id, WAREHOUSE.id);
    // 2.990 kg × 6.000.000 = 17.940.000 đ; thuế 5% = 897.000 đ
    expect([done.subtotalAmount, done.vatAmount, done.totalAmount].map(String)).toEqual(['17940000', '897000', '18837000']);
  });

  it('thu tiền theo đơn: một phần → công nợ giảm; trả vượt bị chặn; hai khoản cùng lúc không làm trả dư', async () => {
    const { order, customer } = await completedOrder(3_000); // 18.000.000 đ
    const pay = (amount: number) =>
      payments.create({ customerId: customer.id, amount, method: 'CASH', allocations: [{ orderId: order.id, amount }] }, ACCOUNTANT.id);

    expect((await debt.summary(customer.id))!.currentDebt).toBe('18000000');
    await pay(8_000_000);
    expect((await debt.summary(customer.id))!.currentDebt).toBe('10000000');
    await expect(pay(10_000_001)).rejects.toThrow('vượt số còn nợ');

    // Hai kế toán cùng nhập khoản 10 triệu (số còn nợ) cùng lúc → chỉ một khoản được ghi
    const results = await Promise.allSettled([pay(10_000_000), pay(10_000_000)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);

    const final = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(final.paidAmount.toString()).toBe('18000000');
    await expectPaymentsConsistent();
    expect((await debt.summary(customer.id))!.currentDebt).toBe('0');
  });

  it('không thu tiền đơn chưa hoàn tất', async () => {
    const { order, customer } = await confirmedOrder(1_000);
    await expect(
      payments.create({ customerId: customer.id, amount: 1, method: 'CASH', allocations: [{ orderId: order.id, amount: 1 }] }, ACCOUNTANT.id),
    ).rejects.toThrow('không phải đơn hoàn tất còn nợ');
  });
});

// ─────────── Phiếu thu gạch nợ nhiều đơn ───────────

describe('Phiếu thu theo khách, gạch nợ nhiều đơn', () => {
  /** Đơn hoàn tất với hạn trả cho trước (đặt thẳng để kiểm thử thứ tự FIFO) */
  async function debtOrder(customerId: number, amount: number, dueDate: string) {
    const n = (await prisma.order.count()) + 1;
    return prisma.order.create({
      data: {
        code: `DH-N-${n}`,
        customerId,
        status: 'COMPLETED',
        subtotalAmount: amount,
        totalAmount: amount,
        completedAt: new Date(),
        dueDate: new Date(`${dueDate}T00:00:00Z`),
        createdById: SALES.id,
      },
    });
  }
  const paidOf = async (id: number) => (await prisma.order.findUniqueOrThrow({ where: { id } })).paidAmount.toString();

  it('tự gạch FIFO: đơn hạn trả sớm nhất trước, một phiếu trả cho nhiều đơn', async () => {
    const c = await makeCustomer();
    // Tạo đơn hạn muộn trước để chắc chắn sắp theo hạn trả chứ không theo id
    const late = await debtOrder(c.id, 5_000_000, '2026-12-20');
    const early = await debtOrder(c.id, 3_000_000, '2026-11-15');
    const mid = await debtOrder(c.id, 4_000_000, '2026-12-01');

    const p = await payments.create({ customerId: c.id, amount: 9_000_000, method: 'BANK_TRANSFER' }, ACCOUNTANT.id);
    // 3tr (hạn 15/11) + 4tr (hạn 1/12) + 2tr vào đơn hạn 20/12
    expect(p.allocations.map((a) => [a.order.code, a.amount.toString()])).toEqual([
      [late.code, '2000000'],
      [early.code, '3000000'],
      [mid.code, '4000000'],
    ]);
    expect([await paidOf(early.id), await paidOf(mid.id), await paidOf(late.id)]).toEqual(['3000000', '4000000', '2000000']);
    expect((await debt.summary(c.id))!.currentDebt).toBe('3000000');

    // Đề xuất cho lần thu tiếp theo chỉ còn đơn hạn 20/12
    const s = await payments.suggest(c.id, 1_000_000);
    expect(s.orders.map((o) => [o.code, o.outstanding, o.suggested])).toEqual([[late.code, '3000000', '1000000']]);
    await expectPaymentsConsistent();
  });

  it('chọn tay: gạch đúng đơn kế toán chọn; tổng phải bằng số thu; không gạch đơn của khách khác', async () => {
    const c = await makeCustomer();
    const other = await makeCustomer();
    const a = await debtOrder(c.id, 3_000_000, '2026-11-15');
    const b = await debtOrder(c.id, 4_000_000, '2026-12-01');
    const x = await debtOrder(other.id, 1_000_000, '2026-11-01');

    // Khách dặn trả cho đơn b trước (dù đơn a hạn sớm hơn)
    await payments.create({ customerId: c.id, amount: 4_000_000, method: 'CASH', allocations: [{ orderId: b.id, amount: 4_000_000 }] }, ACCOUNTANT.id);
    expect([await paidOf(a.id), await paidOf(b.id)]).toEqual(['0', '4000000']);

    await expect(
      payments.create({ customerId: c.id, amount: 2_000_000, method: 'CASH', allocations: [{ orderId: a.id, amount: 1_000_000 }] }, ACCOUNTANT.id),
    ).rejects.toThrow('phải bằng số tiền thu');
    await expect(
      payments.create({ customerId: c.id, amount: 1_000_000, method: 'CASH', allocations: [{ orderId: x.id, amount: 1_000_000 }] }, ACCOUNTANT.id),
    ).rejects.toThrow('không phải đơn hoàn tất còn nợ của khách này');
    await expectPaymentsConsistent();
  });

  it('thu vượt tổng nợ bị chặn (chưa nhận tiền trả trước), không ghi gì', async () => {
    const c = await makeCustomer();
    await debtOrder(c.id, 3_000_000, '2026-11-15');
    await expect(payments.create({ customerId: c.id, amount: 3_000_001, method: 'CASH' }, ACCOUNTANT.id)).rejects.toThrow(
      'vượt tổng nợ',
    );
    expect(await prisma.payment.count()).toBe(0);
    expect(await prisma.paymentAllocation.count()).toBe(0);
  });

  it('hai phiếu thu FIFO cùng lúc cho cùng khách: không gạch trùng, tổng gạch không vượt nợ', async () => {
    const c = await makeCustomer();
    const o1 = await debtOrder(c.id, 3_000_000, '2026-11-15');
    const o2 = await debtOrder(c.id, 4_000_000, '2026-12-01');

    // Mỗi phiếu 5tr, tổng nợ 7tr → phiếu nào đến sau chỉ còn 2tr để gạch → bị từ chối (không nhận trả dư)
    const two = await Promise.allSettled([
      payments.create({ customerId: c.id, amount: 5_000_000, method: 'CASH' }, ACCOUNTANT.id),
      payments.create({ customerId: c.id, amount: 5_000_000, method: 'BANK_TRANSFER' }, ACCOUNTANT.id),
    ]);
    expect(two.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect([await paidOf(o1.id), await paidOf(o2.id)]).toEqual(['3000000', '2000000']);

    // 10 phiếu 700 nghìn cùng lúc tranh 2tr còn lại → đúng 2 phiếu được ghi, đơn không bị trả dư
    const many = await Promise.allSettled(
      Array.from({ length: 10 }, () => payments.create({ customerId: c.id, amount: 700_000, method: 'CASH' }, ACCOUNTANT.id)),
    );
    expect(many.filter((r) => r.status === 'fulfilled')).toHaveLength(2);
    expect(await paidOf(o2.id)).toBe('3400000');
    expect((await debt.summary(c.id))!.currentDebt).toBe('600000');
    await expectPaymentsConsistent();
  });
});

// ─────────── Kiểm kê ───────────

describe('Kiểm kê với cài đặt duyệt', () => {
  it('bật duyệt: phiếu chờ, mỗi lô chỉ một phiếu chờ; Chủ duyệt mới đổi tồn', async () => {
    const lot = await makeLot(5_000, '2026-11-01');
    await settings.update({ adjustmentRequiresApproval: true }, OWNER.id);

    const adj = await inventory.requestAdjustment(lot.id, { countedKg: 4_950, reason: 'Hao hụt' }, WAREHOUSE);
    expect(adj.status).toBe('PENDING');
    // Unique index có điều kiện trong CSDL chặn phiếu chờ thứ hai cho cùng lô
    await expect(inventory.requestAdjustment(lot.id, { countedKg: 4_900, reason: 'Đếm lại' }, WAREHOUSE)).rejects.toThrow(
      'đang có một phiếu kiểm kê chờ duyệt',
    );
    expect((await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).onHandKg).toBe(5_000);

    // Chủ bấm duyệt hai lần cùng lúc → chỉ áp dụng một lần
    await Promise.allSettled([inventory.approveAdjustment(adj.id, OWNER.id), inventory.approveAdjustment(adj.id, OWNER.id)]);
    expect((await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).onHandKg).toBe(4_950);
    await expectLedgerConsistent();
  });

  it('tắt duyệt: áp dụng ngay', async () => {
    const lot = await makeLot(5_000, '2026-11-01');
    await settings.update({ adjustmentRequiresApproval: false }, OWNER.id);

    const adj = await inventory.requestAdjustment(lot.id, { countedKg: 5_020, reason: 'Cân lại' }, WAREHOUSE);

    expect(adj.status).toBe('APPROVED');
    expect((await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } })).onHandKg).toBe(5_020);
  });
});

// Kiểm tra kiểu Decimal được dùng đúng (không phải float)
it('tiền lưu bằng Decimal', async () => {
  const p = await prisma.product.findUniqueOrThrow({ where: { id: 1 } });
  expect(p.listPricePerTon).toBeInstanceOf(Prisma.Decimal);
});
