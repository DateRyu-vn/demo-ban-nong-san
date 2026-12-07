import Link from 'next/link';
import { ActionForm, SubmitButton } from '@/components/forms';
import { PageHead, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { PRICE_GROUP, date, dateTime, kg, money } from '@/lib/format';
import { can, getMe } from '@/lib/session';
import { acceptQuote, rejectQuote, sendQuote } from '../actions';

export const metadata = { title: 'Chi tiết báo giá' };

interface QuoteDetail {
  id: number;
  code: string;
  status: string;
  validUntil: string;
  deliveryAddress: string | null;
  subtotalAmount: string;
  vatAmount: string;
  shippingFee: string;
  totalAmount: string;
  note: string | null;
  createdAt: string;
  customer: { id: number; code: string; name: string; priceGroup: string };
  items: { id: number; quantityKg: number; pricePerTon: string; lineAmount: string; vatRate: number; vatAmount: string; product: { code: string; name: string } }[];
  order: { id: number; code: string; status: string } | null;
  createdBy: { fullName: string };
}

export default async function QuoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [me, q] = await Promise.all([getMe(), api<QuoteDetail>(`/quotes/${id}`)]);
  const sales = can(me, 'SALES');

  return (
    <>
      <PageHead title={`Báo giá ${q.code}`} sub={<StatusBadge status={q.status} kind="quote" />}>
        {sales && q.status === 'DRAFT' && (
          <ActionForm action={sendQuote.bind(null, q.id)}>
            <SubmitButton>Đánh dấu đã gửi khách</SubmitButton>
          </ActionForm>
        )}
        {sales && q.status === 'SENT' && (
          <ActionForm action={acceptQuote.bind(null, q.id)} confirm="Khách đồng ý? Hệ thống sẽ tạo đơn hàng chờ xác nhận.">
            <SubmitButton className="btn gold">Khách đồng ý → tạo đơn</SubmitButton>
          </ActionForm>
        )}
        {sales && (q.status === 'DRAFT' || q.status === 'SENT') && (
          <ActionForm action={rejectQuote.bind(null, q.id)} confirm="Ghi nhận khách từ chối báo giá này?">
            <SubmitButton className="btn danger">Khách từ chối</SubmitButton>
          </ActionForm>
        )}
      </PageHead>

      {q.order && (
        <p className="alert alert-info">
          Đã tạo đơn <Link href={`/quan-tri/don-hang/${q.order.id}`}>{q.order.code}</Link> (<StatusBadge status={q.order.status} kind="order" />)
        </p>
      )}

      <div className="card">
        <dl className="dl">
          <dt>Khách</dt>
          <dd>
            <Link href={`/quan-tri/khach-hang/${q.customer.id}`}>{q.customer.name}</Link> ({PRICE_GROUP[q.customer.priceGroup]})
          </dd>
          <dt>Hiệu lực đến</dt>
          <dd>{date(q.validUntil)}</dd>
          <dt>Giao đến</dt>
          <dd>{q.deliveryAddress ?? '—'}</dd>
          <dt>Người lập</dt>
          <dd>
            {q.createdBy.fullName}, {dateTime(q.createdAt)}
          </dd>
          <dt>Ghi chú</dt>
          <dd>{q.note ?? '—'}</dd>
        </dl>
      </div>

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Sản phẩm</th>
              <th className="num">Khối lượng</th>
              <th className="num">Giá / tấn</th>
              <th className="num">Thành tiền</th>
              <th className="num">VAT</th>
            </tr>
          </thead>
          <tbody>
            {q.items.map((i) => (
              <tr key={i.id}>
                <td>{i.product.name}</td>
                <td className="num">{kg(i.quantityKg)}</td>
                <td className="num">{money(i.pricePerTon)}</td>
                <td className="num">{money(i.lineAmount)}</td>
                <td className="num">
                  {money(i.vatAmount)}
                  <div className="muted small">{i.vatRate}%</div>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={3}>Tiền hàng chưa thuế · thuế GTGT</th>
              <th className="num">{money(q.subtotalAmount)}</th>
              <th className="num">{money(q.vatAmount)}</th>
            </tr>
            <tr>
              <th colSpan={4}>Phí vận chuyển (không tính thuế)</th>
              <th className="num">{money(q.shippingFee)}</th>
            </tr>
            <tr>
              <th colSpan={4}>Tổng cộng (gồm VAT)</th>
              <th className="num">{money(q.totalAmount)}</th>
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}
