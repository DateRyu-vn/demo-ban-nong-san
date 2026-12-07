import { Prisma } from '@prisma/client';
import { lineAmount, vatAmount } from './money';

describe('Tính tiền (Decimal, không dùng float)', () => {
  it('thành tiền = kg × giá/tấn ÷ 1000', () => {
    expect(lineAmount(20_150, 6_520_000).toString()).toBe('131378000');
  });

  it('làm tròn nửa lên đến đồng', () => {
    // 1 kg × 1.500 đ/tấn = 1,5 đ → 2 đ;  1 kg × 1.499 đ/tấn = 1,499 đ → 1 đ
    expect(lineAmount(1, 1_500).toString()).toBe('2');
    expect(lineAmount(1, 1_499).toString()).toBe('1');
  });

  it('không mắc lỗi số thực: 0,1 + 0,2 tấn', () => {
    const sum = lineAmount(100, 3_000_000).plus(lineAmount(200, 3_000_000));
    expect(sum.toString()).toBe(lineAmount(300, 3_000_000).toString());
  });

  it('thuế GTGT theo dòng, làm tròn đến đồng', () => {
    expect(vatAmount(131_378_000, 5).toString()).toBe('6568900');
    expect(vatAmount(new Prisma.Decimal(19_990), 10).toString()).toBe('1999');
    expect(vatAmount(15, 10).toString()).toBe('2'); // 1,5 đ → 2 đ
    expect(vatAmount(1_000_000, 0).toString()).toBe('0');
  });
});
