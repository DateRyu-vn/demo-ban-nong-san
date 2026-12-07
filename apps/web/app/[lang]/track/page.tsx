import type { Metadata } from 'next';
import { t, type Lang } from '@/lib/i18n';
import { alternates } from '@/lib/seo';
import { TrackForm } from './track-form';

type Props = { params: Promise<{ lang: Lang }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const d = t(lang).track;
  return { title: d.title, description: d.intro, alternates: alternates(lang, '/track') };
}

export default async function TrackPage({ params }: Props) {
  const { lang } = await params;
  const d = t(lang).track;
  return (
    <div className="site-inner section narrow">
      <h1>{d.title}</h1>
      <p className="lead">{d.intro}</p>
      <TrackForm lang={lang} />
    </div>
  );
}
