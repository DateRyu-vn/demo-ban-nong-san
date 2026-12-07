'use server';

// Server Action của trang công khai. Không cần đăng nhập; API công khai tự kiểm tra dữ liệu.
import { ApiError } from '@/lib/api';
import { dec, num, str, type ActionState } from '@/lib/actions';
import { publicApi } from '@/lib/public-api';

/**
 * texts.invalid: thông báo thay cho lỗi kiểm tra dữ liệu (400) của API, dùng ở bản tiếng Anh
 * vì API trả thông báo tiếng Việt. Để trống thì hiện nguyên thông báo của API.
 * texts.tooMany: khi API chặn vì gửi quá nhiều lần (429).
 */
export async function sendQuoteRequest(
  texts: { thanks: string; invalid: string; tooMany: string },
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    await publicApi('/quote-requests', {
      method: 'POST',
      body: {
        contactName: str(form, 'contactName'),
        companyName: str(form, 'companyName'),
        phone: str(form, 'phone'),
        email: str(form, 'email'),
        productId: num(form, 'productId'),
        quantityTons: dec(form, 'quantityTons'),
        deliveryAddress: str(form, 'deliveryAddress'),
        message: str(form, 'message'),
        website: str(form, 'website'), // ô bẫy bot, người thật để trống
      },
    });
    return { ok: texts.thanks };
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.status === 429) return { error: texts.tooMany };
    return { error: texts.invalid || e.message };
  }
}

export interface LookupResult {
  code: string;
  status: string;
  orderedAt: string;
  completedAt: string | null;
  dueDate: string | null;
  totalAmount: string;
  paidAmount: string;
  outstanding: string;
  customerName: string;
  items: { quantityKg: number; deliveredKg: number; product: { name: string; nameEn: string | null } }[];
  deliveries: { code: string; weighedAt: string; netKg: number }[];
}

// error: 'notFound' | 'invalid' | 'tooMany' (trang tự đổi ra chữ theo ngôn ngữ) hoặc thông báo khác
export type LookupState = { error?: string; order?: LookupResult } | undefined;

export async function lookupOrder(_: LookupState, form: FormData): Promise<LookupState> {
  try {
    const order = await publicApi<LookupResult>('/orders/lookup', {
      method: 'POST',
      body: { code: str(form, 'code'), phone: str(form, 'phone') },
    });
    return { order };
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return { error: 'notFound' };
    if (e instanceof ApiError && e.status === 400) return { error: 'invalid' };
    if (e instanceof ApiError && e.status === 429) return { error: 'tooMany' };
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
}
