import type { Metadata } from 'next';
import { ProductCard } from '@/components/product-card';
import { t, type Lang } from '@/lib/i18n';
import { publicApi, type PublicProduct } from '@/lib/public-api';
import { alternates } from '@/lib/seo';

type Props = { params: Promise<{ lang: Lang }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const d = t(lang);
  return { title: d.products.title, description: d.products.intro, alternates: alternates(lang, '/products') };
}

export default async function ProductsPage({ params }: Props) {
  const { lang } = await params;
  const d = t(lang);
  const products = await publicApi<PublicProduct[]>('/products');

  // Nhóm sản phẩm theo loại, giữ thứ tự loại như trong từ điển
  const groups = Object.keys(d.category)
    .map((cat) => ({ cat, items: products.filter((p) => p.category === cat) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="site-inner section">
      <h1>{d.products.title}</h1>
      <p className="lead">{d.products.intro}</p>
      {groups.map((g) => (
        <section key={g.cat} style={{ marginTop: 28 }}>
          <h2>{d.category[g.cat]}</h2>
          <div className="product-grid">
            {g.items.map((p) => (
              <ProductCard key={p.id} p={p} lang={lang} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
