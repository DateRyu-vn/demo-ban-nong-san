// Gọi API công khai (/api/public/...) từ phía server của Next. Không dùng cookie đăng nhập.
import { ApiError, clientIpHeader } from './api';

const API_URL = process.env.API_URL ?? 'http://localhost:5100/api';

export interface PublicProduct {
  id: number;
  slug: string;
  code: string;
  name: string;
  nameEn: string | null;
  category: string;
  description: string | null;
  saleUnit: string;
  kgPerUnit: number;
  fatPct: string | null;
  starchPct: string | null;
  moisturePct: string | null;
}

export async function publicApi<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${API_URL}/public${path}`, {
    method: init.method ?? 'GET',
    // Chỉ gửi IP khi gửi form (POST): trang chỉ đọc không cần, và vẫn dựng sẵn (static) được
    headers: { 'Content-Type': 'application/json', ...(init.method && init.method !== 'GET' ? await clientIpHeader() : {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: 'no-store',
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : undefined;
  if (!res.ok) {
    const msg = Array.isArray(body?.message) ? body.message.join('; ') : (body?.message ?? `Lỗi ${res.status}`);
    throw new ApiError(res.status, msg, body);
  }
  return body as T;
}

/** Sản phẩm theo slug; trả null nếu không có (để trang gọi notFound()) */
export async function findProduct(slug: string): Promise<PublicProduct | null> {
  try {
    return await publicApi<PublicProduct>(`/products/${encodeURIComponent(slug)}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}
