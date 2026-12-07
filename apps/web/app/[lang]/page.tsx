import type { Metadata } from 'next';
import Link from 'next/link';
import { ProductCard } from '@/components/product-card';
import { t, type Lang } from '@/lib/i18n';
import { publicApi, type PublicProduct } from '@/lib/public-api';
import { alternates } from '@/lib/seo';

type Props = { params: Promise<{ lang: Lang }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return { alternates: alternates(lang) };
}

export default async function HomePage({ params }: Props) {
  const { lang } = await params;
  const d = t(lang);
  const products = await publicApi<PublicProduct[]>('/products');

  return (
    <>
      <section className="hero">
        <div className="site-inner">
          <p className="hero-kicker">{d.tagline}</p>
          <h1>{d.hero.title}</h1>
          <p className="hero-text">{d.hero.text}</p>
          <div className="actions">
            <Link className="btn gold" href={`/${lang}/quote`}>
              {d.hero.cta}
            </Link>
            <Link className="btn ghost-light" href={`/${lang}/products`}>
              {d.hero.secondary}
            </Link>
          </div>
        </div>
      </section>

      <section className="site-inner strengths">
        {d.strengths.map((s) => (
          <div key={s.title} className="strength">
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </div>
        ))}
      </section>

      <section className="site-inner section">
        <div className="section-head">
          <h2>{d.products.title}</h2>
          <Link href={`/${lang}/products`}>{d.hero.secondary} →</Link>
        </div>
        <div className="product-grid">
          {products.slice(0, 6).map((p) => (
            <ProductCard key={p.id} p={p} lang={lang} />
          ))}
        </div>
      </section>

      <section className="cta-band">
        <div className="site-inner cta-row">
          <h2>{d.quote.intro}</h2>
          <Link className="btn gold" href={`/${lang}/quote`}>
            {d.hero.cta}
          </Link>
        </div>
      </section>
    </>
  );
}
