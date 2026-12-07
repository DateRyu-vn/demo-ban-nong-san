import Link from 'next/link';
import { ActionForm, SubmitButton } from '@/components/forms';
import { Empty, PageHead } from '@/components/ui';
import { api, qs, type Page } from '@/lib/api';
import { PAYMENT_METHOD, date, money, todayIso } from '@/lib/format';
import type { Customer, PaymentSuggestion } from '@/lib/types';
import { createPayment } from '../actions';

export const metadata = { title: 'Lập phiếu thu' };

type SP = { customerId?: string; amount?: string };

/**
 * Lập phiếu thu, 3 bước trên cùng một trang:
 *  1. Chọn khách, nhập số tiền khách trả → "Xem đề xuất" (form GET, đổi URL).
 *  2. Xem các đơn còn nợ và đề xuất gạch nợ FIFO (đơn hạn trả sớm nhất trước). Có thể chuyển sang tự nhập.
 *  3. Lưu: API khoá khách + các đơn rồi mới gạch, nên hai phiếu thu cùng lúc không gạch trùng.
 */
export default async function NewPaymentPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const customerId = Number(sp.customerId) || undefined;
  const amount = Number(String(sp.amount ?? '').replace(/[.\s]/g, '')) || 0;

  const customers = await api<Page<Customer>>(`/customers${qs({ pageSize: 100 })}`);
  // Chỉ hiện khách đang nợ (và khách đang chọn, nếu có)
  const debtors = customers.items.filter((c) => Number(c.debt.currentDebt) > 0 || c.id === customerId);
  const s = customerId ? await api<PaymentSuggestion>(`/payments/suggest${qs({ customerId, amount })}`) : null;

  return (
    <>
      <PageHead title="Lập phiếu thu" sub="Một lần khách trả tiền có thể gạch nợ cho nhiều đơn">
        <Link className="btn ghost" href="/quan-tri/thu-tien">
          ← Danh sách phiếu thu
        </Link>
      </PageHead>

      <form className="filters card">
        <div className="field">
          <label htmlFor="customerId">Khách hàng</label>
          <select id="customerId" name="customerId" defaultValue={customerId ?? ''} required>
            <option value="" disabled>
              — Chọn khách đang nợ —
            </option>
            {debtors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name} (nợ {money(c.debt.currentDebt)})
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="amount">Số tiền khách trả (đ)</label>
          <input id="amount" name="amount" type="number" min={0} step={1000} defaultValue={amount || ''} placeholder="vd 150000000" />
        </div>
        <button className="btn" type="submit">
          Xem đề xuất gạch nợ
        </button>
      </form>

      {s && (
        <div className="card">
          <h2>
            Đơn còn nợ của {s.customer.name} · tổng {money(s.totalOutstanding)}
          </h2>
          {s.orders.length === 0 ? (
            <Empty>Khách không còn đơn nào đang nợ.</Empty>
          ) : (
            <ActionForm
              action={createPayment.bind(null, s.customer.id, s.orders.map((o) => o.orderId))}
              confirm="Lưu phiếu thu? Số tiền sẽ được gạch vào các đơn ngay."
            >
              {Number(s.unallocated) > 0 && (
                <p className="alert alert-error">
                  Số tiền lớn hơn tổng nợ {money(s.unallocated)}. Hệ thống chưa nhận tiền trả trước, hãy giảm số tiền thu.
                </p>
              )}
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Đơn</th>
                      <th>Hạn trả</th>
                      <th className="num">Tổng đơn</th>
                      <th className="num">Đã trả</th>
                      <th className="num">Còn nợ</th>
                      <th className="num">Gạch lần này (đ)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.orders.map((o) => {
                      const overdue = o.dueDate !== null && o.dueDate < todayIso();
                      return (
                        <tr key={o.orderId}>
                          <td>
                            <Link href={`/quan-tri/don-hang/${o.orderId}`}>{o.code}</Link>
                          </td>
                          <td className={overdue ? 'danger-text' : undefined}>
                            {date(o.dueDate)}
                            {overdue && ' · quá hạn'}
                          </td>
                          <td className="num">{money(o.totalAmount)}</td>
                          <td className="num">{money(o.paidAmount)}</td>
                          <td className="num">{money(o.outstanding)}</td>
                          <td className="num">
                            <input
                              name={`alloc_${o.orderId}`}
                              type="number"
                              min={0}
                              max={Number(o.outstanding)}
                              defaultValue={Number(o.suggested) || ''}
                              aria-label={`Gạch nợ đơn ${o.code}`}
                              style={{ width: 150, textAlign: 'right' }}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div style={{ margin: '14px 0' }}>
                <b>Cách gạch nợ</b>
                <label className="check">
                  <input type="radio" name="mode" value="fifo" defaultChecked /> Tự động: đơn có hạn trả sớm nhất trước (số trong bảng là
                  đề xuất, hệ thống tính lại lúc lưu)
                </label>
                <label className="check">
                  <input type="radio" name="mode" value="manual" /> Theo số tôi nhập trong bảng (vd khách dặn trả cho đơn cụ thể)
                </label>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="pay-amount">Số tiền thu (đ)</label>
                  <input id="pay-amount" name="amount" type="number" min={1} defaultValue={amount || ''} required />
                </div>
                <div className="field">
                  <label htmlFor="method">Hình thức</label>
                  <select id="method" name="method" defaultValue="BANK_TRANSFER">
                    {Object.entries(PAYMENT_METHOD).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="paidAt">Ngày thu</label>
                  <input id="paidAt" name="paidAt" type="date" max={todayIso()} defaultValue={todayIso()} />
                </div>
                <div className="field">
                  <label htmlFor="reference">Số giao dịch</label>
                  <input id="reference" name="reference" placeholder="FT…" />
                </div>
                <div className="field wide">
                  <label htmlFor="note">Ghi chú</label>
                  <input id="note" name="note" />
                </div>
              </div>
              <SubmitButton className="btn gold">Lưu phiếu thu</SubmitButton>
            </ActionForm>
          )}
        </div>
      )}
    </>
  );
}
