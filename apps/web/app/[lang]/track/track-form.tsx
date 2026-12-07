'use client';

// Form tra cứu đơn: gửi qua Server Action (POST), kết quả hiện ngay bên dưới, không đưa số điện thoại lên URL.
import { startTransition, useActionState } from 'react';
import { numberFmt, productName, t, type Lang } from '@/lib/i18n';
import { lookupOrder } from '../actions';

export function TrackForm({ lang }: { lang: Lang }) {
  const [state, action, pending] = useActionState(lookupOrder, undefined);
  const d = t(lang);
  const o = state?.order;
  const locale = lang === 'vi' ? 'vi-VN' : 'en-GB';
  const money = (v: string) => `${numberFmt(lang, v, 0)} đ`;
  const kg = (v: number) => `${numberFmt(lang, v, 0)} kg`;
  const day = (v: string | null, utc = false) =>
    v ? new Intl.DateTimeFormat(locale, { timeZone: utc ? 'UTC' : 'Asia/Ho_Chi_Minh' }).format(new Date(v)) : '—';

  return (
    <>
      <div className="card">
        <form
          onSubmit={(e) => {
            // Không dùng <form action>, vì React 19 sẽ xoá các ô sau khi gửi (kể cả khi sai)
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            startTransition(() => action(data));
          }}
        >
          <fieldset disabled={pending}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="code">{d.track.code}</label>
                <input id="code" name="code" required placeholder="DH-2612-0311" autoCapitalize="characters" />
              </div>
              <div className="field">
                <label htmlFor="phone">{d.track.phone}</label>
                <input id="phone" name="phone" required inputMode="tel" autoComplete="tel" />
              </div>
            </div>
            <button className="btn" type="submit">
              {pending ? '…' : d.track.submit}
            </button>
          </fieldset>
          {state?.error && (
            <p className="alert alert-error" role="alert">
              {state.error === 'notFound' || state.error === 'invalid' || state.error === 'tooMany'
                ? d.track[state.error]
                : state.error}
            </p>
          )}
        </form>
      </div>

      {o && (
        <div className="card" aria-live="polite">
          <h2>
            {o.code} · {o.customerName}
          </h2>
          <p className={`order-status st-${o.status}`}>{d.orderStatus[o.status]}</p>
          <dl className="dl">
            <dt>{d.track.orderedAt}</dt>
            <dd>{day(o.orderedAt)}</dd>
            <dt>{d.track.total}</dt>
            <dd>{money(o.totalAmount)}</dd>
            <dt>{d.track.paid}</dt>
            <dd>{money(o.paidAmount)}</dd>
            {o.status === 'COMPLETED' && Number(o.outstanding) > 0 && (
              <>
                <dt>{d.track.outstanding}</dt>
                <dd>
                  <b>{money(o.outstanding)}</b>
                </dd>
                <dt>{d.track.dueDate}</dt>
                <dd>{day(o.dueDate, true)}</dd>
              </>
            )}
          </dl>

          <table style={{ marginTop: 14 }}>
            <thead>
              <tr>
                <th>{d.track.product}</th>
                <th className="num">{d.track.ordered}</th>
                <th className="num">{d.track.delivered}</th>
              </tr>
            </thead>
            <tbody>
              {o.items.map((i, idx) => (
                <tr key={idx}>
                  <td>{productName(i.product, lang)}</td>
                  <td className="num">{kg(i.quantityKg)}</td>
                  <td className="num">{kg(i.deliveredKg)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3 style={{ marginTop: 14 }}>{d.track.deliveries}</h3>
          {o.deliveries.length === 0 ? (
            <p className="muted">{d.track.none}</p>
          ) : (
            <ul>
              {o.deliveries.map((x) => (
                <li key={x.code}>
                  {x.code} · {day(x.weighedAt)} · {kg(x.netKg)}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
