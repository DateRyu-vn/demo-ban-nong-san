import { Prisma } from '@prisma/client';

/**
 * Thành tiền = kg × giá/tấn ÷ 1000, làm tròn đến đồng (nửa lên).
 * Tính bằng Decimal (thư viện decimal.js đi kèm Prisma), không dùng số thực float.
 * Ví dụ: 20.150 kg × 6.520.000 đ/tấn = 131.378.000 đ.
 */
export function lineAmount(kg: number, pricePerTon: Prisma.Decimal | number | string): Prisma.Decimal {
  return new Prisma.Decimal(pricePerTon).mul(kg).div(1000).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);
}

/**
 * Tiền thuế GTGT của một dòng = tiền hàng × thuế suất % ÷ 100, làm tròn đến đồng (nửa lên).
 * Tính theo TỪNG DÒNG rồi cộng lại, nên khi xem đơn, thuế từng dòng cộng đúng bằng thuế cả đơn.
 * Ví dụ: 131.378.000 đ × 5% = 6.568.900 đ.
 */
export function vatAmount(amount: Prisma.Decimal | number | string, ratePct: number): Prisma.Decimal {
  return new Prisma.Decimal(amount).mul(ratePct).div(100).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);
}

/** Các thuế suất GTGT dùng trong hệ thống (%) */
export const VAT_RATES = [0, 5, 8, 10] as const;
