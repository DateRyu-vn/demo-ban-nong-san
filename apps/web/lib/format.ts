// Định dạng hiển thị kiểu Việt Nam

const vnd = new Intl.NumberFormat('vi-VN');

/** "131900000" → "131.900.000 đ" (tiền từ API là chuỗi để không mất chính xác) */
export function money(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === '') return '—';
  return `${vnd.format(Number(v))} đ`;
}

/** 20150 → "20.150 kg" */
export function kg(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  return `${vnd.format(v)} kg`;
}

/** 20150 → "20,15 tấn" */
export function tons(v: number): string {
  return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(v / 1000)} tấn`;
}

/** Cột DATE (00:00 UTC) → "07/12/2026" */
export function date(v: string | null | undefined): string {
  if (!v) return '—';
  return new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC' }).format(new Date(v));
}

/** Cột thời gian → "07/12/2026 14:05" theo giờ Việt Nam */
export function dateTime(v: string | null | undefined): string {
  if (!v) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(v));
}

export function pct(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(Number(v))} %`;
}

/** Hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD (giá trị mặc định cho ô ngày) */
export function todayIso(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d);
}

// ─────────── Nhãn tiếng Việt cho các giá trị enum ───────────

export const PRICE_GROUP: Record<string, string> = {
  DEALER_L1: 'Đại lý cấp 1',
  DEALER_L2: 'Đại lý cấp 2',
  FACTORY: 'Nhà máy',
  RETAIL: 'Khách lẻ',
};

export const CATEGORY: Record<string, string> = {
  RICE_BRAN: 'Cám gạo',
  PELLET_BRAN: 'Cám ép viên',
  BROKEN_RICE: 'Tấm',
  RICE: 'Gạo',
  BY_PRODUCT: 'Phụ phẩm',
};

export const SALE_UNIT: Record<string, string> = { KG: 'kg', TON: 'tấn', BAG_50KG: 'bao 50 kg' };

export const ORDER_STATUS: Record<string, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã giữ hàng',
  DELIVERING: 'Đang giao',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã huỷ',
};

export const QUOTE_STATUS: Record<string, string> = {
  DRAFT: 'Nháp',
  SENT: 'Đã gửi',
  ACCEPTED: 'Khách đồng ý',
  REJECTED: 'Từ chối',
  EXPIRED: 'Hết hạn',
};

export const REQUEST_STATUS: Record<string, string> = { NEW: 'Mới', QUOTED: 'Đã báo giá', REJECTED: 'Không xử lý' };

export const ADJUSTMENT_STATUS: Record<string, string> = { PENDING: 'Chờ duyệt', APPROVED: 'Đã áp dụng', REJECTED: 'Từ chối' };

export const MOVEMENT_TYPE: Record<string, string> = {
  RECEIPT: 'Nhập lô',
  RESERVE: 'Giữ hàng',
  RELEASE: 'Bỏ giữ',
  ISSUE: 'Xuất giao',
  ADJUST: 'Kiểm kê',
};

export const PAYMENT_METHOD: Record<string, string> = { CASH: 'Tiền mặt', BANK_TRANSFER: 'Chuyển khoản' };
