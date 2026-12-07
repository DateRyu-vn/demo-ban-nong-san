import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Specs } from '@/components/product-card';
import { numberFmt, productName, t, type Lang } from '@/lib/i18n';
import { findProduct } from '@/lib/public-api';
import { alternates } from '@/lib/seo';

type Props = { params: Promise<{ lang: Lang; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const p = await findProduct(slug);
  if (!p) return {};
  const d = t(lang);
  const name = productName(p, lang);
  const description =
    lang === 'vi' && p.description ? p.description : `${name} · ${d.category[p.category]} · ${d.siteName}`;
  return {
    title: name,
    description,
    alternates: alternates(lang, `/products/${p.slug}`),
    // Không khai báo openGraph ở đây: khai báo sẽ đè mất ảnh xem trước dùng chung của layout.
    // og:title, og:description tự lấy từ title, description ở trên.
  };
}

export default async function ProductPage({ params }: Props) {
  const { lang, slug } = await params;
  const p = await findProduct(slug);
  if (!p) notFound();
  const d = t(lang);
  const name = productName(p, lang);

  // Dữ liệu có cấu trúc (schema.org) để máy tìm kiếm hiểu đây là trang sản phẩm.
  // Không đưa giá vì giá bán sỉ thay đổi theo nhóm khách.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    sku: p.code,
    category: d.category[p.category],
    description: p.description ?? undefined,
    brand: { '@type': 'Brand', name: d.siteName },
  };

  return (
    <div className="site-inner section">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <p>
        <Link href={`/${lang}/products`}>{d.products.back}</Link>
      </p>
      <div className="product-detail">
        <div className={`product-swatch big cat-${p.category}`} aria-hidden>
          {d.category[p.category]}
        </div>
        <div>
          <h1>{name}</h1>
          <p className="muted">
            {p.code} · {d.category[p.category]}
            {lang === 'vi' && p.nameEn && ` · ${p.nameEn}`}
          </p>
          {lang === 'vi' && p.description && <p className="lead">{p.description}</p>}
          <dl className="dl" style={{ margin: '14px 0' }}>
            <dt>{d.products.unit}</dt>
            <dd>
              {d.saleUnit[p.saleUnit]}
              {p.saleUnit === 'BAG_50KG' || p.kgPerUnit === 1 ? '' : ` (${numberFmt(lang, p.kgPerUnit)} kg)`}
            </dd>
          </dl>
          <h2>{d.products.specs}</h2>
          <Specs p={p} lang={lang} />
          <p className="muted small">{d.products.lotNote}</p>
          <Link className="btn gold" href={`/${lang}/quote?product=${p.slug}`}>
            {d.products.askPrice}
          </Link>
        </div>
      </div>
    </div>
  );
}
