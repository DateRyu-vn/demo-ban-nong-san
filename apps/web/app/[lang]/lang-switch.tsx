'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Đổi ngôn ngữ, giữ nguyên trang đang xem: /vi/products/cam-lau ⇄ /en/products/cam-lau */
export function LangSwitch({ lang }: { lang: string }) {
  const pathname = usePathname();
  const other = lang === 'vi' ? 'en' : 'vi';
  const href = pathname.replace(/^\/(vi|en)(?=\/|$)/, `/${other}`);
  return (
    <Link href={href} className="lang-switch" hrefLang={other} lang={other}>
      {other === 'en' ? 'English' : 'Tiếng Việt'}
    </Link>
  );
}
