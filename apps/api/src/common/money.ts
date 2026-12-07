import { Prisma } from '@prisma/client';

/**
 * Thành tiền = kg × giá/tấn ÷ 1000, làm tròn đến đồng (nửa lên).
 * Tính bằng Decimal (thư viện decimal.js đi kèm Prisma), không dùng số thực float.
 * Ví dụ: 20.150 kg × 6.520.000 đ/tấn = 131.378.000 đ.
 */
export function lineAmount(kg: number, pricePerTon: Prisma.Decimal | number | string): Prisma.Decimal {
  return new Prisma.Decimal(pricePerTon).mul(kg).div(1000).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);
}
