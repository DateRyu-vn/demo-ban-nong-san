import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { fontClasses } from '@/lib/fonts';
import { isLang, LANGS, t, type Lang } from '@/lib/i18n';
import { SITE_URL } from '@/lib/seo';
import { LangSwitch } from './lang-switch';
import '../globals.css';

// Layout gốc cho trang công khai: /vi/... và /en/...
export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}
export const dynamicParams = false; // chỉ chấp nhận vi, en; còn lại 404

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const d = t(lang);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${d.siteName} · ${d.tagline}`, template: `%s · ${d.siteName}` },
    description: d.metaDescription,
    openGraph: { siteName: d.siteName, locale: lang === 'vi' ? 'vi_VN' : 'en_US', type: 'website' },
  };
}

export default async function PublicLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const d = t(lang as Lang);

  return (
    <html lang={lang} className={fontClasses}>
      <body className="site">
        <div className="demo-bar">{d.demoNotice}</div>
        <header className="site-header">
          <div className="site-inner site-header-row">
            <Link href={`/${lang}`} className="site-logo">
              <span className="site-logo-mark" aria-hidden>
                PS
              </span>
              {d.siteName}
            </Link>
            <nav className="site-nav">
              <Link href={`/${lang}/products`}>{d.nav.products}</Link>
              <Link href={`/${lang}/track`}>{d.nav.track}</Link>
              <Link href={`/${lang}/quote`} className="btn gold sm">
                {d.nav.quote}
              </Link>
              <LangSwitch lang={lang} />
            </nav>
          </div>
        </header>

        <main>{children}</main>

        <footer className="site-footer">
          <div className="site-inner site-footer-row">
            <div>
              <div className="site-logo">{d.siteName}</div>
              <p>{d.tagline}</p>
            </div>
            <div>
              <p>{d.footer.address}</p>
              <p>{d.footer.hours}</p>
            </div>
            <div>
              <p>
                <Link href="/dang-nhap">{d.footer.staff}</Link>
              </p>
              <p className="small">{d.demoNotice}</p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
