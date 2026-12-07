import type { Metadata } from 'next';
import { ActionForm, SubmitButton } from '@/components/forms';
import { productName, t, type Lang } from '@/lib/i18n';
import { publicApi, type PublicProduct } from '@/lib/public-api';
import { alternates } from '@/lib/seo';
import { sendQuoteRequest } from '../actions';

type Props = { params: Promise<{ lang: Lang }>; searchParams: Promise<{ product?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const d = t(lang).quote;
  return { title: d.title, description: d.intro, alternates: alternates(lang, '/quote') };
}

export default async function QuotePage({ params, searchParams }: Props) {
  const [{ lang }, { product }] = await Promise.all([params, searchParams]);
  const d = t(lang).quote;
  const products = await publicApi<PublicProduct[]>('/products');
  const selected = products.find((p) => p.slug === product)?.id;

  return (
    <div className="site-inner section narrow">
      <h1>{d.title}</h1>
      <p className="lead">{d.intro}</p>
      <div className="card">
        <ActionForm action={sendQuoteRequest.bind(null, { thanks: d.thanks, invalid: d.invalid, tooMany: d.tooMany })}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="contactName">{d.contactName} *</label>
              <input id="contactName" name="contactName" required minLength={2} autoComplete="name" />
            </div>
            <div className="field">
              <label htmlFor="companyName">{d.companyName}</label>
              <input id="companyName" name="companyName" autoComplete="organization" />
            </div>
            <div className="field">
              <label htmlFor="phone">{d.phone} *</label>
              <input id="phone" name="phone" required inputMode="tel" autoComplete="tel" placeholder="0909 123 456" />
            </div>
            <div className="field">
              <label htmlFor="email">{d.email}</label>
              <input id="email" name="email" type="email" autoComplete="email" />
            </div>
            <div className="field">
              <label htmlFor="productId">{d.product}</label>
              <select id="productId" name="productId" defaultValue={selected ?? ''}>
                <option value="">{d.anyProduct}</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {productName(p, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="quantityTons">{d.quantity} *</label>
              <input id="quantityTons" name="quantityTons" type="number" min="0.05" step="0.05" required defaultValue={20} />
            </div>
            <div className="field wide">
              <label htmlFor="deliveryAddress">{d.address}</label>
              <input id="deliveryAddress" name="deliveryAddress" autoComplete="street-address" />
            </div>
            <div className="field wide">
              <label htmlFor="message">{d.message}</label>
              <textarea id="message" name="message" rows={3} />
            </div>
            {/* Ô bẫy bot: ẩn khỏi người dùng và trình đọc màn hình */}
            <div className="hp" aria-hidden>
              <label htmlFor="website">Website</label>
              <input id="website" name="website" tabIndex={-1} autoComplete="off" />
            </div>
          </div>
          <p className="muted small">{d.privacy}</p>
          <SubmitButton className="btn gold" pendingText={d.sending}>
            {d.submit}
          </SubmitButton>
        </ActionForm>
      </div>
    </div>
  );
}
