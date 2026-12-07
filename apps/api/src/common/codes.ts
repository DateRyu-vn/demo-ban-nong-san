/**
 * Mã chứng từ: <TIỀN TỐ>-<YYMM>-<id 4 chữ số>, vd DH-2612-0311.
 *
 * Gắn id (do sequence của PostgreSQL cấp, luôn duy nhất) thay vì đếm "số thứ tự trong tháng",
 * vì đếm như vậy thì hai người tạo cùng lúc sẽ đếm ra cùng một số → trùng mã.
 * Cách dùng: tạo bản ghi với mã tạm, lấy id, rồi cập nhật mã, trong cùng một transaction.
 *
 * Tiền tố: BG báo giá, DH đơn hàng, PG phiếu giao, PT phiếu thu.
 */
export function docCode(prefix: 'BG' | 'DH' | 'PG' | 'PT', date: Date, id: number): string {
  // Tháng theo giờ Việt Nam
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit' })
    .format(date)
    .split('-');
  return `${prefix}-${y.slice(2)}${m}-${String(id).padStart(4, '0')}`;
}
