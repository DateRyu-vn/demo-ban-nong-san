import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

// /robots.txt: cho máy tìm kiếm đọc trang công khai, chặn phần nội bộ
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/quan-tri', '/dang-nhap'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
