/**
 * KIỂM THỬ TÍCH HỢP cho API công khai (không cần đăng nhập), trên CSDL nongsan_phusa_test.
 * Trọng tâm: khách chỉ thấy đúng phần được phép, tra cứu đơn phải đúng cả mã lẫn số điện thoại.
 */
import { BadRequestException, NotFoundException, ValidationPipe } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { OrderLookupDto, PublicQuoteRequestDto } from '../src/public/public.dto';
import { PublicService } from '../src/public/public.service';

const prisma = new PrismaService();
const service = new PublicService(prisma);
// Cùng cấu hình ValidationPipe như main.ts, để kiểm tra DTO đúng như khi chạy thật
const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
const validate = <T>(cls: new () => T, body: object): Promise<T> =>
  pipe.transform(body, { type: 'body', metatype: cls }) as Promise<T>;

async function resetDb() {
  await prisma.$executeRawUnsafe(`
    TRUNCATE app_settings, stock_adjustments, audit_logs, payment_allocations, payments, delivery_lines, deliveries,
             order_allocations, order_items, orders, quote_items, quotes, quote_requests,
             stock_movements, lots, price_list_items, customers, products, users
    RESTART IDENTITY CASCADE`);
  await prisma.user.create({ data: { id: 1, email: 'chu@test', fullName: 'Chủ', role: 'OWNER', passwordHash: 'x' } });
  await prisma.product.createMany({
    data: [
      { id: 1, code: 'CAM', slug: 'cam', name: 'Cám lau', category: 'RICE_BRAN', listPricePerTon: 6_000_000, fatPct: 15 },
      { id: 2, code: 'CU', slug: 'cu', name: 'Hàng ngừng bán', category: 'RICE', listPricePerTon: 1, isActive: false },
    ],
  });
  const customer = await prisma.customer.create({ data: { code: 'KH1', name: 'Trại A', phone: '0909123456' } });
  await prisma.order.create({
    data: {
      code: 'DH-2612-0001',
      customerId: customer.id,
      status: 'COMPLETED',
      subtotalAmount: 30_000_000,
      totalAmount: 30_000_000,
      paidAmount: 10_000_000,
      createdById: 1,
      items: { create: { productId: 1, quantityKg: 5000, deliveredKg: 5000, pricePerTon: 6_000_000, lineAmount: 30_000_000, vatRate: 0 } },
    },
  });
}

beforeAll(() => prisma.$connect());
afterAll(() => prisma.$disconnect());
beforeEach(resetDb);

describe('Sản phẩm công khai', () => {
  it('chỉ trả sản phẩm đang bán, không có giá', async () => {
    const list = await service.listProducts();
    expect(list.map((p) => p.slug)).toEqual(['cam']);
    expect(list[0]).not.toHaveProperty('listPricePerTon');
    expect(list[0]).not.toHaveProperty('minStockKg');
  });

  it('sản phẩm ngừng bán → 404', async () => {
    await expect(service.productBySlug('cu')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('Yêu cầu báo giá từ web', () => {
  it('lưu trạng thái NEW, đổi tấn ra kg, chuẩn hoá số điện thoại', async () => {
    const dto = await validate(PublicQuoteRequestDto, {
      contactName: 'Nguyễn Văn A',
      phone: '0909.111 222',
      productId: 1,
      quantityTons: 2.5,
    });
    await service.createQuoteRequest(dto);
    const saved = await prisma.quoteRequest.findFirstOrThrow();
    expect(saved).toMatchObject({ status: 'NEW', quantityKg: 2500, phone: '0909111222', productId: 1 });
  });

  it('ô bẫy bot có nội dung → trả ok nhưng không lưu', async () => {
    const dto = await validate(PublicQuoteRequestDto, {
      contactName: 'Bot',
      phone: '0909111222',
      quantityTons: 1,
      website: 'http://spam.example',
    });
    expect(await service.createQuoteRequest(dto)).toEqual({ ok: true });
    expect(await prisma.quoteRequest.count()).toBe(0);
  });

  it('dữ liệu sai bị chặn ở DTO: số điện thoại, số lượng, field lạ', async () => {
    await expect(validate(PublicQuoteRequestDto, { contactName: 'A B', phone: '123', quantityTons: 1 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(validate(PublicQuoteRequestDto, { contactName: 'A B', phone: '0909111222', quantityTons: 0 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      validate(PublicQuoteRequestDto, { contactName: 'A B', phone: '0909111222', quantityTons: 1, status: 'QUOTED' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('sản phẩm ngừng bán → báo lỗi', async () => {
    const dto = await validate(PublicQuoteRequestDto, { contactName: 'A B', phone: '0909111222', productId: 2, quantityTons: 1 });
    await expect(service.createQuoteRequest(dto)).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('Tra cứu đơn', () => {
  it('đúng mã + số điện thoại (gõ thường, có dấu chấm) → thấy đơn, không lộ số điện thoại', async () => {
    const dto = await validate(OrderLookupDto, { code: ' dh-2612-0001 ', phone: '0909.123.456' });
    const order = await service.lookupOrder(dto);
    expect(order).toMatchObject({ code: 'DH-2612-0001', status: 'COMPLETED', customerName: 'Trại A', outstanding: '20000000' });
    expect(JSON.stringify(order)).not.toContain('0909123456');
  });

  it('sai số điện thoại và sai mã trả CÙNG một thông báo', async () => {
    const wrongPhone = service.lookupOrder({ code: 'DH-2612-0001', phone: '0909999999' });
    const wrongCode = service.lookupOrder({ code: 'DH-2612-9999', phone: '0909123456' });
    await expect(wrongPhone).rejects.toBeInstanceOf(NotFoundException);
    await expect(wrongCode).rejects.toBeInstanceOf(NotFoundException);
    const msg = async (p: Promise<unknown>) => p.catch((e: Error) => e.message);
    expect(await msg(service.lookupOrder({ code: 'DH-2612-0001', phone: '0909999999' }))).toBe(
      await msg(service.lookupOrder({ code: 'DH-2612-9999', phone: '0909123456' })),
    );
  });
});
