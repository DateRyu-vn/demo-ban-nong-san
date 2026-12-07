import type { Metadata } from 'next';
import type { Lang } from './i18n';

/** Địa chỉ gốc của trang (link tuyệt đối trong SEO, sitemap, ảnh xem trước). Đặt SITE_URL khi triển khai. */
export const SITE_URL = process.env.SITE_URL ?? 'http://localhost:5101';

/**
 * Link chuẩn (canonical) + bản ngôn ngữ khác (hreflang) cho một trang công khai.
 * path là phần sau /vi hoặc /en, vd '/products/cam-lau'.
 * Máy tìm kiếm nhờ đó biết hai trang là bản dịch của nhau, không coi là nội dung trùng.
 */
export function alternates(lang: Lang, path = ''): Metadata['alternates'] {
  return {
    canonical: `/${lang}${path}`,
    languages: { vi: `/vi${path}`, en: `/en${path}`, 'x-default': `/vi${path}` },
  };
}
