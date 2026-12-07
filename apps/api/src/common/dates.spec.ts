import { formatDateOnly, parseDateOnly, todayVN } from './dates';

describe('dates', () => {
  it('todayVN lấy ngày theo giờ Việt Nam, không theo UTC', () => {
    // 18:30 UTC ngày 5/12 = 01:30 sáng 6/12 ở Việt Nam
    expect(formatDateOnly(todayVN(new Date('2026-12-05T18:30:00Z')))).toBe('2026-12-06');
    // 16:59 UTC ngày 5/12 = 23:59 tối 5/12 ở Việt Nam
    expect(formatDateOnly(todayVN(new Date('2026-12-05T16:59:00Z')))).toBe('2026-12-05');
  });

  it('parseDateOnly trả về 00:00 UTC', () => {
    expect(parseDateOnly('2026-12-10').toISOString()).toBe('2026-12-10T00:00:00.000Z');
  });

  it('parseDateOnly từ chối chuỗi sai dạng', () => {
    expect(() => parseDateOnly('10/12/2026')).toThrow();
    expect(() => parseDateOnly('2026-13-40')).toThrow();
  });
});
