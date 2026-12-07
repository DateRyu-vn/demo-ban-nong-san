import Link from 'next/link';
import { ActionForm, SubmitButton } from '@/components/forms';
import { Empty, PageHead, Pagination, StatusBadge } from '@/components/ui';
import { api, qs, type Page } from '@/lib/api';
import { QUOTE_STATUS, date, dateTime, kg, money } from '@/lib/format';
import { can, getMe } from '@/lib/session';
import { rejectRequest } from './actions';

export const metadata = { title: 'Báo giá' };

interface RequestRow {
  id: number;
  contactName: string;
  companyName: string | null;
  phone: string;
  quantityKg: number;
  deliveryAddress: string | null;
  message: string | null;
  status: string;
  createdAt: string;
  product: { code: string; name: string } | null;
}
interface QuoteRow {
  id: number;
  code: string;
  status: string;
  validUntil: string;
  totalAmount: string;
  createdAt: string;
  customer: { code: string; name: string };
}

type SP = { status?: string; page?: string };

export default async function QuotesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const [me, requests, quotes] = await Promise.all([
    getMe(),
    api<Page<RequestRow>>('/quote-requests?status=NEW&pageSize=50'),
    api<Page<QuoteRow>>(`/quotes${qs({ ...sp, pageSize: 20 })}`),
  ]);
  const sales = can(me, 'SALES');

  return (
    <>
      <PageHead title="Báo giá" sub="Yêu cầu từ website → báo giá → khách đồng ý thì thành đơn hàng">
        {sales && (
          <Link className="btn gold" href="/quan-tri/bao-gia/moi">
            + Lập báo giá
          </Link>
        )}
      </PageHead>

      <div className="card">
        <h2>Yêu cầu báo giá mới ({requests.total})</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Gửi lúc</th>
                <th>Người gửi</th>
                <th>Sản phẩm</th>
                <th className="num">Khối lượng</th>
                <th>Lời nhắn</th>
                {sales && <th />}
              </tr>
            </thead>
            <tbody>
              {requests.items.map((r) => (
                <tr key={r.id}>
                  <td className="nowrap">{dateTime(r.createdAt)}</td>
                  <td>
                    {r.contactName}
                    {r.companyName && ` · ${r.companyName}`}
                    <div className="muted small">{r.phone}</div>
                  </td>
                  <td>{r.product?.name ?? '—'}</td>
                  <td className="num">{kg(r.quantityKg)}</td>
                  <td className="small">
                    {r.message}
                    {r.deliveryAddress && <div className="muted">Giao: {r.deliveryAddress}</div>}
                  </td>
                  {sales && (
                    <td>
                      <div className="actions">
                        <Link className="btn sm" href={`/quan-tri/bao-gia/moi?requestId=${r.id}`}>
                          Lập báo giá
                        </Link>
                        <ActionForm action={rejectRequest.bind(null, r.id)} confirm="Đánh dấu yêu cầu này là không xử lý?">
                          <SubmitButton className="btn sm danger">Bỏ qua</SubmitButton>
                        </ActionForm>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {requests.items.length === 0 && <Empty>Không có yêu cầu mới.</Empty>}
        </div>
      </div>

      <div className="card">
        <h2>Danh sách báo giá</h2>
        <div className="filters">
          <Link className={`btn sm ${!sp.status ? '' : 'ghost'}`} href="/quan-tri/bao-gia">
            Tất cả
          </Link>
          {Object.entries(QUOTE_STATUS).map(([v, l]) => (
            <Link key={v} className={`btn sm ${sp.status === v ? '' : 'ghost'}`} href={`/quan-tri/bao-gia?status=${v}`}>
              {l}
            </Link>
          ))}
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã</th>
                <th>Khách</th>
                <th>Lập lúc</th>
                <th>Hiệu lực đến</th>
                <th>Trạng thái</th>
                <th className="num">Tổng tiền</th>
              </tr>
            </thead>
            <tbody>
              {quotes.items.map((q) => (
                <tr key={q.id}>
                  <td>
                    <Link href={`/quan-tri/bao-gia/${q.id}`}>{q.code}</Link>
                  </td>
                  <td>{q.customer.name}</td>
                  <td>{dateTime(q.createdAt)}</td>
                  <td>{date(q.validUntil)}</td>
                  <td>
                    <StatusBadge status={q.status} kind="quote" />
                  </td>
                  <td className="num">{money(q.totalAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {quotes.items.length === 0 && <Empty>Chưa có báo giá.</Empty>}
        </div>
        <Pagination page={quotes.page} pageSize={quotes.pageSize} total={quotes.total} basePath="/quan-tri/bao-gia" params={sp} />
      </div>
    </>
  );
}
