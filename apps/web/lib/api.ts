// Gọi API NestJS TỪ PHÍA SERVER của Next.js (Server Component, Server Action).
// Token đăng nhập nằm trong cookie httpOnly: trình duyệt gửi cookie cho Next, Next gắn vào header gọi API.
// JavaScript chạy trên trình duyệt không bao giờ đọc được token.
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';

export const TOKEN_COOKIE = 'phusa_token';
const API_URL = process.env.API_URL ?? 'http://localhost:5100/api';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: Record<string, unknown>,
  ) {
    super(message);
  }
}

/** Lấy thông báo lỗi tiếng Việt từ body lỗi của NestJS ({ message: string | string[] }) */
function errorMessage(body: Record<string, unknown> | undefined, status: number): string {
  const msg = body?.message;
  if (Array.isArray(msg)) return msg.join('; ');
  if (typeof msg === 'string') {
    const shortages = body?.shortages;
    return Array.isArray(shortages) ? `${msg}: ${shortages.join('; ')}` : msg;
  }
  return `Lỗi ${status}`;
}

/**
 * IP thật của người dùng, gửi cho API trong header X-Client-IP để API giới hạn số lần thử theo IP
 * (API chỉ thấy IP của server Next). Caddy hoặc Vercel đặt X-Forwarded-For bằng IP thật, giá trị đầu tiên là của người dùng.
 * Khi API mở ra Internet (Render), gửi kèm khoá INTERNAL_API_KEY để API biết header này đến từ server của mình.
 */
export async function clientIpHeader(): Promise<Record<string, string>> {
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim();
  const key = process.env.INTERNAL_API_KEY;
  return { ...(ip && { 'X-Client-IP': ip }), ...(key && { 'X-Internal-Key': key }) };
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  const res = await fetch(`${API_URL}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(await clientIpHeader()),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: 'no-store', // dữ liệu nghiệp vụ luôn lấy mới
  });

  // Hết phiên / bị khoá tài khoản → về trang đăng nhập
  if (res.status === 401 && !path.startsWith('/auth/login')) redirect('/dang-nhap?het-phien=1');

  const text = await res.text();
  const body = text ? JSON.parse(text) : undefined;
  if (!res.ok) throw new ApiError(res.status, errorMessage(body, res.status), body);
  return body as T;
}

/** Danh sách có phân trang từ API */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Ghép query string, bỏ các tham số rỗng */
export function qs(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  const s = sp.toString();
  return s ? `?${s}` : '';
}
