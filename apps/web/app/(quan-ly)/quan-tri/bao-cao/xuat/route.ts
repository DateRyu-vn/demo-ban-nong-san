// Tải file Excel báo cáo: trình duyệt gọi route này (cùng tên miền, có cookie),
// Next gắn token vào header rồi chuyển tiếp file từ API về. Trình duyệt không cần biết token.
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { TOKEN_COOKIE } from '@/lib/api';

const API_URL = process.env.API_URL ?? 'http://localhost:5100/api';

export async function GET(req: NextRequest) {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) return NextResponse.redirect(new URL('/dang-nhap', req.url));

  // Chỉ chuyển tiếp 2 tham số cần thiết
  const sp = new URLSearchParams();
  for (const k of ['from', 'to']) {
    const v = req.nextUrl.searchParams.get(k);
    if (v) sp.set(k, v);
  }

  const res = await fetch(`${API_URL}/reports/export?${sp}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (res.status === 401) return NextResponse.redirect(new URL('/dang-nhap?het-phien=1', req.url));
  if (!res.ok) {
    // Lỗi (sai khoảng ngày, không có quyền…): trả lời dạng chữ cho dễ đọc
    const body = await res.json().catch(() => ({}));
    const msg = Array.isArray(body.message) ? body.message.join('; ') : (body.message ?? `Lỗi ${res.status}`);
    return new NextResponse(`Không xuất được báo cáo: ${msg}`, {
      status: res.status,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  return new NextResponse(res.body, {
    headers: {
      'Content-Type': res.headers.get('content-type') ?? 'application/octet-stream',
      'Content-Disposition': res.headers.get('content-disposition') ?? 'attachment; filename="bao-cao.xlsx"',
      'Cache-Control': 'no-store',
    },
  });
}
