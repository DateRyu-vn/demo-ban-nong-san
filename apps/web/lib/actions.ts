// Tiện ích cho Server Action: chạy lệnh gọi API, bắt lỗi thành thông báo để hiện trên form.
import { ApiError } from './api';

export type ActionState = { error?: string; ok?: string } | undefined;

/** Lấy giá trị chữ từ form, bỏ khoảng trắng; ô trống → undefined */
export function str(form: FormData, name: string): string | undefined {
  const v = form.get(name);
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t === '' ? undefined : t;
}

/** Ô số: "20.000" hoặc "20000" → 20000; ô trống → undefined */
export function num(form: FormData, name: string): number | undefined {
  const v = str(form, name);
  if (v === undefined) return undefined;
  const n = Number(v.replace(/[.\s]/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
}

/** Ô số thập phân (độ béo, độ ẩm…): "15.2" hoặc "15,2" → 15.2. Khác num(): dấu chấm là dấu thập phân. */
export function dec(form: FormData, name: string): number | undefined {
  const v = str(form, name);
  if (v === undefined) return undefined;
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
}

/** Ô nhập theo tấn → kg (số nguyên) */
export function tonsToKg(form: FormData, name: string): number | undefined {
  const v = str(form, name);
  if (v === undefined) return undefined;
  return Math.round(Number(v.replace(',', '.')) * 1000);
}

/**
 * Chạy fn; lỗi từ API → { error }. Lưu ý: redirect() của Next ném một lỗi đặc biệt,
 * phải ném lại để Next xử lý, không được "nuốt".
 */
export async function attempt(fn: () => Promise<ActionState | void>): Promise<ActionState> {
  try {
    return (await fn()) ?? { ok: 'Đã lưu' };
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
}
