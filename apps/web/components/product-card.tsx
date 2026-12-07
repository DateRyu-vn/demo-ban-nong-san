import Link from 'next/link';
import { numberFmt, productName, t, type Lang } from '@/lib/i18n';
import type { PublicProduct } from '@/lib/public-api';

/** Bảng chỉ tiêu cam kết (béo, tinh bột, ẩm); bỏ qua chỉ tiêu không có */
export function Specs({ p, lang }: { p: PublicProduct; lang: Lang }) {
  const d = t(lang).products;
  const rows = [
    [d.fat, p.fatPct],
    [d.starch, p.starchPct],
    [d.moisture, p.moisturePct],
  ].filter(([, v]) => v !== null) as [string, string][];
  if (rows.length === 0) return null;
  return (
    <dl className="specs">
      {rows.map(([label, v]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{numberFmt(lang, v)} %</dd>
        </div>
      ))}
    </dl>
  );
}

export function ProductCard({ p, lang }: { p: PublicProduct; lang: Lang }) {
  const d = t(lang);
  return (
    <article className="product-card">
      {/* Không dùng ảnh thật: khối màu theo loại hàng thay cho ảnh sản phẩm */}
      <div className={`product-swatch cat-${p.category}`} aria-hidden>
        {d.category[p.category]}
      </div>
      <div className="product-body">
        <h3>
          <Link href={`/${lang}/products/${p.slug}`}>{productName(p, lang)}</Link>
        </h3>
        <p className="muted small">
          {d.products.unit}: {d.saleUnit[p.saleUnit]}
        </p>
        <Specs p={p} lang={lang} />
        <div className="actions">
          <Link className="btn ghost sm" href={`/${lang}/products/${p.slug}`}>
            {d.products.detail}
          </Link>
          <Link className="btn gold sm" href={`/${lang}/quote?product=${p.slug}`}>
            {d.products.askPrice}
          </Link>
        </div>
      </div>
    </article>
  );
}
