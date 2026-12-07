import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';
import { publicApi, type PublicProduct } from '@/lib/public-api';

export const dynamic = 'force-dynamic'; // lấy danh sách sản phẩm mới nhất mỗi lần, không cần API lúc build

// /sitemap.xml: mọi trang công khai, mỗi trang kèm bản ngôn ngữ còn lại
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await publicApi<PublicProduct[]>('/products');
  const paths = ['', '/products', '/quote', '/track', ...products.map((p) => `/products/${p.slug}`)];
  return paths.map((path) => ({
    url: `${SITE_URL}/vi${path}`,
    alternates: { languages: { vi: `${SITE_URL}/vi${path}`, en: `${SITE_URL}/en${path}` } },
  }));
}
