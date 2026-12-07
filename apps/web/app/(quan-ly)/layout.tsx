import type { Metadata } from 'next';
import { fontClasses } from '@/lib/fonts';
import '../globals.css';

// Layout gốc cho phần nội bộ (đăng nhập, quản trị). Trang công khai có layout gốc riêng ở app/[lang].
export const metadata: Metadata = {
  title: { default: 'Quản trị', template: '%s · Nông sản Phù Sa' },
  robots: { index: false, follow: false }, // không cho máy tìm kiếm lập chỉ mục trang nội bộ
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={fontClasses}>
      <body>{children}</body>
    </html>
  );
}
