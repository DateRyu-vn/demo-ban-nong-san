import Link from 'next/link';
import { Empty, PageHead, Pagination, StatusBadge } from '@/components/ui';
import { api, qs, type Page } from '@/lib/api';
import { ORDER_STATUS, date, dateTime, money } from '@/lib/format';
import { can, getMe } from '@/lib/session';

export const metadata = { title: 'Đơn hàng' };

interface OrderRow {
  id: number;
  code: string;
  status: string;
  orderedAt: string;
  dueDate: string | null;
  totalAmount: string;
  paidAmount: string;
  customer: { code: string; name: string };
}

type SP = { status?: string; search?: string; from?: string; to?: string; page?: string };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const [me, data] = await Promise.all([getMe(), api<Page<OrderRow>>(`/orders${qs({ ...sp, pageSize: 25 })}`)]);

  return (
    <>
      <PageHead title="Đơn hàng" sub="Chờ xác nhận → Đã giữ hàng → Đang giao → Hoàn tất">
        {can(me, 'SALES') && (
          <Link className="btn gold" href="/quan-tri/don-hang/moi">
            + Tạo đơn
          </Link>
        )}
      </PageHead>

      <form className="filters">
        <div className="field">
          <label htmlFor="search">Mã đơn</label>
          <input id="search" name="search" defaultValue={sp.search} placeholder="DH-2612-…" />
        </div>
        <div className="field">
          <label htmlFor="status">Trạng thái</label>
          <select id="status" name="status" defaultValue={sp.status ?? ''}>
            <option value="">Tất cả</option>
            {Object.entries(ORDER_STATUS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="from">Đặt từ ngày</label>
          <input id="from" name="from" type="date" defaultValue={sp.from} />
        </div>
        <div className="field">
          <label htmlFor="to">Đến ngày</label>
          <input id="to" name="to" type="date" defaultValue={sp.to} />
        </div>
        <button className="btn ghost" type="submit">
          Lọc
        </button>
      </form>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Mã đơn</th>
              <th>Khách</th>
              <th>Ngày đặt</th>
              <th>Trạng thái</th>
              <th>Hạn trả</th>
              <th className="num">Tổng tiền</th>
              <th className="num">Còn nợ</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((o) => {
              const owed = Number(o.totalAmount) - Number(o.paidAmount);
              return (
                <tr key={o.id}>
                  <td>
                    <Link href={`/quan-tri/don-hang/${o.id}`}>{o.code}</Link>
                  </td>
                  <td>{o.customer.name}</td>
                  <td className="nowrap">{dateTime(o.orderedAt)}</td>
                  <td>
                    <StatusBadge status={o.status} kind="order" />
                  </td>
                  <td>{date(o.dueDate)}</td>
                  <td className="num">{money(o.totalAmount)}</td>
                  <td className="num">{o.status === 'COMPLETED' && owed > 0 ? money(owed) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {data.items.length === 0 && <Empty>Không có đơn phù hợp.</Empty>}
      </div>
      <Pagination page={data.page} pageSize={data.pageSize} total={data.total} basePath="/quan-tri/don-hang" params={sp} />
    </>
  );
}
