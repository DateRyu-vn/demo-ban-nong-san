import { NextResponse, type NextRequest } from 'next/server';

// Chặn sớm: vào trang quản trị mà chưa có cookie đăng nhập → chuyển về trang đăng nhập.
// (Chỉ kiểm tra có cookie; token có hợp lệ không thì API sẽ kiểm tra ở mỗi lần gọi.)
export function middleware(req: NextRequest) {
  if (!req.cookies.get('phusa_token')) {
    return NextResponse.redirect(new URL('/dang-nhap', req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ['/quan-tri/:path*'] };
