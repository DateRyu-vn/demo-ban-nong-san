import Link from 'next/link';
import { ActionForm, SubmitButton } from '@/components/forms';
import { Empty, PageHead, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { PRICE_GROUP, date, dateTime, money } from '@/lib/format';
import { can, getMe } from '@/lib/session';
import type { Customer } from '@/lib/types';
import { updateCredit, updateCustomer } from '../actions';
import { CustomerFields } from '../customer-fields';

export const metadata = { title: 'Chi tiết khách hàng' };

interface Detail extends Customer {
  orders: {
    id: number;
    code: string;
    status: string;
    orderedAt: string;
    dueDate: string | null;
    totalAmount: string;
    paidAmount: string;
  }[];
}

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [me, c] = await Promise.all([getMe(), api<Detail>(`/customers/${id}`)]);
  const d = c.debt;

  return (
    <>
      <PageHead title={c.name} sub={`${c.code} · ${PRICE_GROUP[c.priceGroup]} · ${c.phone}`}>
        {can(me, 'SALES') && (
          <Link className="btn gold" href={`/quan-tri/don-hang/moi?customerId=${c.id}`}>
            + Tạo đơn
          </Link>
        )}
        {can(me, 'ACCOUNTANT') && Number(c.debt.currentDebt) > 0 && (
          <Link className="btn ghost" href={`/quan-tri/thu-tien/moi?customerId=${c.id}`}>
            Thu tiền
          </Link>
        )}
      </PageHead>

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <div className="kpi">
          <div className="kpi-label">Hạn mức · {c.paymentTermDays} ngày</div>
          <div className="kpi-value">{money(d.creditLimit)}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Đang nợ (đơn đã giao xong)</div>
          <div className="kpi-value">{money(d.currentDebt)}</div>
        </div>
        <div className={`kpi ${Number(d.overdueDebt) > 0 ? 'danger' : ''}`}>
          <div className="kpi-label">Quá hạn</div>
          <div className="kpi-value">{money(d.overdueDebt)}</div>
        </div>
        <div className="kpi warn">
          <div className="kpi-label">Còn được nợ (trừ cả đơn đang mở)</div>
          <div className="kpi-value">{money(d.availableCredit)}</div>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h2>Thông tin</h2>
          <dl className="dl">
            <dt>Người liên hệ</dt>
            <dd>{c.contactName ?? '—'}</dd>
            <dt>Email</dt>
            <dd>{c.email ?? '—'}</dd>
            <dt>Mã số thuế</dt>
            <dd>{c.taxCode ?? '—'}</dd>
            <dt>Địa chỉ</dt>
            <dd>
              {c.address ?? '—'}
              {c.province && `, ${c.province}`}
            </dd>
            <dt>Đơn đang mở</dt>
            <dd>{money(d.openOrdersAmount)}</dd>
            <dt>Đến hạn trong 7 ngày</dt>
            <dd>{money(d.dueSoonDebt)}</dd>
            <dt>Ghi chú</dt>
            <dd>{c.note ?? '—'}</dd>
          </dl>
        </div>

        {can(me) && (
          <div className="card">
            <h2>Hạn mức công nợ (chỉ Chủ)</h2>
            <ActionForm action={updateCredit.bind(null, c.id)}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="creditLimit">Hạn mức (đ)</label>
                  <input id="creditLimit" name="creditLimit" type="number" min={0} step={1000000} defaultValue={c.creditLimit} required />
                </div>
                <div className="field">
                  <label htmlFor="paymentTermDays">Số ngày được nợ</label>
                  <input id="paymentTermDays" name="paymentTermDays" type="number" min={0} max={365} defaultValue={c.paymentTermDays} required />
                </div>
                <div className="field wide">
                  <label htmlFor="reason">Lý do (ghi vào nhật ký)</label>
                  <input id="reason" name="reason" />
                </div>
              </div>
              <SubmitButton className="btn gold">Lưu hạn mức</SubmitButton>
            </ActionForm>
          </div>
        )}
      </div>

      <div className="card">
        <h2>20 đơn gần nhất</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Ngày đặt</th>
                <th>Trạng thái</th>
                <th>Hạn trả</th>
                <th className="num">Tổng tiền</th>
                <th className="num">Đã trả</th>
              </tr>
            </thead>
            <tbody>
              {c.orders.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/quan-tri/don-hang/${o.id}`}>{o.code}</Link>
                  </td>
                  <td>{dateTime(o.orderedAt)}</td>
                  <td>
                    <StatusBadge status={o.status} kind="order" />
                  </td>
                  <td>{date(o.dueDate)}</td>
                  <td className="num">{money(o.totalAmount)}</td>
                  <td className="num">{money(o.paidAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {c.orders.length === 0 && <Empty>Khách chưa có đơn.</Empty>}
        </div>
      </div>

      {can(me, 'SALES') && (
        <div className="card">
          <h2>Sửa thông tin</h2>
          <ActionForm action={updateCustomer.bind(null, c.id)}>
            <CustomerFields c={c} />
            <label className="check" style={{ marginBottom: 12 }}>
              <input type="checkbox" name="isActive" defaultChecked={c.isActive} /> Đang giao dịch
            </label>
            <SubmitButton>Lưu thay đổi</SubmitButton>
          </ActionForm>
        </div>
      )}
    </>
  );
}
