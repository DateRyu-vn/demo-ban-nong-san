import { ImageResponse } from 'next/og';
import { isLang, t } from '@/lib/i18n';

// Ảnh xem trước khi chia sẻ link (Zalo, Facebook…): vẽ bằng code, không dùng ảnh/logo của ai.
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Nông sản Phù Sa';

export default async function OgImage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const d = t(isLang(lang) ? lang : 'vi');
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          background: 'linear-gradient(150deg, #0b5226 0%, #0e6430 60%, #3e9244 100%)',
          color: '#fff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div
            style={{
              width: 76,
              height: 76,
              borderRadius: 16,
              background: '#efb61f',
              color: '#2a1f00',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 36,
              fontWeight: 700,
            }}
          >
            PS
          </div>
          <div style={{ fontSize: 44, fontWeight: 700 }}>{d.siteName}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontSize: 62, fontWeight: 700, lineHeight: 1.1, maxWidth: 1000 }}>{d.hero.title}</div>
          <div style={{ fontSize: 30, color: '#fcda7d' }}>{d.tagline}</div>
        </div>
        <div style={{ fontSize: 22, opacity: 0.75 }}>{d.demoNotice}</div>
      </div>
    ),
    size,
  );
}
