// Tiện ích ngày cho các cột kiểu DATE (@db.Date).
// Prisma lưu/đọc cột DATE theo 00:00 UTC, nên mọi "ngày" trong code đều biểu diễn là 00:00 UTC.

const VN_TZ = 'Asia/Ho_Chi_Minh';

/** Ngày hôm nay theo giờ Việt Nam, dạng 00:00 UTC (dùng so sánh với cột DATE). */
export function todayVN(now: Date = new Date()): Date {
  // en-CA cho ra dạng YYYY-MM-DD
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: VN_TZ }).format(now);
  return new Date(`${ymd}T00:00:00Z`);
}

/** '2026-12-10' → Date 00:00 UTC. Báo lỗi nếu chuỗi sai dạng. */
export function parseDateOnly(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`Ngày không hợp lệ: ${value}`);
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new Error(`Ngày không hợp lệ: ${value}`);
  return d;
}

/**
 * '2026-12-10' → thời điểm 00:00 giờ Việt Nam của ngày đó (dùng lọc cột thời gian như created_at).
 * Khác parseDateOnly: hàm kia dùng cho cột DATE, hàm này cho cột TIMESTAMP.
 */
export function startOfDayVN(value: string): Date {
  parseDateOnly(value); // kiểm tra dạng
  return new Date(`${value}T00:00:00+07:00`);
}

/** Date (00:00 UTC) → '2026-12-10' */
export function formatDateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}
