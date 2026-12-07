import Link from 'next/link';
import { Empty, PageHead, Pagination } from '@/components/ui';
import { api, qs, type Page } from '@/lib/api';
import { PAYMENT_METHOD, date, money } from '@/lib/format';
import type { Customer, Payment } from '@/lib/types';

export const metadata = { title: 'Thu tiền' };

type SP = { customerId?: string; page?: string };

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const [data, customers] = await Promise.all([
    api<Page<Payment>>(`/payments${qs({ ...sp, pageSize: 20 })}`),
    api<Page<Customer>>(`/customers${qs({ pageSize: 100 })}`),
  ]);

  return (
    <>
      <PageHead title="Thu tiền" sub="Mỗi phiếu thu gắn với một khách, có thể gạch nợ cho nhiều đơn">
        <Link className="btn gold" href={`/quan-tri/thu-tien/moi${qs({ customerId: sp.customerId })}`}>
          + Lập phiếu thu
        </Link>
      </PageHead>

      <form className="filters">
        <div className="field">
          <label htmlFor="customerId">Khách</label>
          <select id="customerId" name="customerId" defaultValue={sp.customerId ?? ''}>
            <option value="">Tất cả</option>
            {customers.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
        </div>
        <button className="btn ghost" type="submit">
          Lọc
        </button>
      </form>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Mã phiếu</th>
              <th>Ngày thu</th>
              <th>Khách</th>
              <th>Hình thức</th>
              <th>Gạch nợ vào đơn</th>
              <th className="num">Số tiền</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link href={`/quan-tri/thu-tien/${p.id}`}>{p.code}</Link>
                </td>
                <td>{date(p.paidAt)}</td>
                <td>
                  <Link href={`/quan-tri/khach-hang/${p.customer.id}`}>{p.customer.name}</Link>
                </td>
                <td>{PAYMENT_METHOD[p.method]}</td>
                <td className="small">
                  {p.allocations.map((a, i) => (
                    <span key={a.id}>
                      {i > 0 && ' · '}
                      <Link href={`/quan-tri/don-hang/${a.order.id}`}>{a.order.code}</Link>: {money(a.amount)}
                    </span>
                  ))}
                </td>
                <td className="num">{money(p.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.items.length === 0 && <Empty>Chưa có phiếu thu.</Empty>}
      </div>
      <Pagination page={data.page} pageSize={data.pageSize} total={data.total} basePath="/quan-tri/thu-tien" params={sp} />
    </>
  );
}
