'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { api, ApiError, TOKEN_COOKIE } from '@/lib/api';
import { str, type ActionState } from '@/lib/actions';

/**
 * Đăng nhập: Next gọi API lấy token rồi lưu vào cookie httpOnly.
 * httpOnly → JavaScript trên trình duyệt không đọc được (giảm rủi ro bị đánh cắp qua XSS).
 * sameSite=lax → trang web khác không gửi kèm cookie khi POST sang (giảm rủi ro CSRF).
 */
export async function login(_prev: ActionState, form: FormData): Promise<ActionState> {
  let token: string;
  try {
    const res = await api<{ accessToken: string }>('/auth/login', {
      method: 'POST',
      body: { email: str(form, 'email') ?? '', password: (form.get('password') as string) ?? '' },
    });
    token = res.accessToken;
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }

  (await cookies()).set(TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 8 * 60 * 60, // bằng thời hạn token bên API
  });
  redirect('/quan-tri');
}

export async function logout() {
  (await cookies()).delete(TOKEN_COOKIE);
  redirect('/dang-nhap');
}
