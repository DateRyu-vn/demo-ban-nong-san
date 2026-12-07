import Link from 'next/link';
import { PageHead } from '@/components/ui';
import { api } from '@/lib/api';
import { PAYMENT_METHOD, date, dateTime, money } from '@/lib/format';
import type { Payment } from '@/lib/types';

export const metadata = { title: 'Phiếu thu' };

export default async function PaymentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await api<Payment>(`/payments/${id}`);

  return (
    <>
      <PageHead title={`Phiếu thu ${p.code}`} sub={<Link href={`/quan-tri/khach-hang/${p.customer.id}`}>{p.customer.name}</Link>}>
        <Link className="btn ghost" href={`/quan-tri/thu-tien/moi?customerId=${p.customer.id}`}>
          Thu tiếp của khách này
        </Link>
      </PageHead>

      <div className="grid grid-2">
        <div className="card">
          <dl className="dl">
            <dt>Số tiền</dt>
            <dd>
              <b>{money(p.amount)}</b>
            </dd>
            <dt>Ngày thu</dt>
            <dd>{dateTime(p.paidAt)}</dd>
            <dt>Hình thức</dt>
            <dd>
              {PAYMENT_METHOD[p.method]}
              {p.reference && ` · ${p.reference}`}
            </dd>
            <dt>Người ghi</dt>
            <dd>{p.createdBy?.fullName ?? '—'}</dd>
            <dt>Ghi chú</dt>
            <dd>{p.note ?? '—'}</dd>
          </dl>
        </div>

        <div className="card">
          <h2>Gạch nợ vào đơn</h2>
          <table>
            <thead>
              <tr>
                <th>Đơn</th>
                <th>Hạn trả</th>
                <th className="num">Gạch</th>
                <th className="num">Đơn còn nợ</th>
              </tr>
            </thead>
            <tbody>
              {p.allocations.map((a) => (
                <tr key={a.id}>
                  <td>
                    <Link href={`/quan-tri/don-hang/${a.order.id}`}>{a.order.code}</Link>
                  </td>
                  <td>{date(a.order.dueDate)}</td>
                  <td className="num">{money(a.amount)}</td>
                  <td className="num">{money(Number(a.order.totalAmount) - Number(a.order.paidAmount))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th colSpan={2}>Tổng</th>
                <th className="num">{money(p.amount)}</th>
                <th />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </>
  );
}
