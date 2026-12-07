import Link from 'next/link';
import { Empty, PageHead, Pagination } from '@/components/ui';
import { api, qs, type Page } from '@/lib/api';
import { PRICE_GROUP, money } from '@/lib/format';
import { can, getMe } from '@/lib/session';
import type { Customer } from '@/lib/types';

export const metadata = { title: 'Khách hàng' };

type SP = { search?: string; priceGroup?: string; active?: string; page?: string };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const [me, data] = await Promise.all([getMe(), api<Page<Customer>>(`/customers${qs({ ...sp, pageSize: 20 })}`)]);

  return (
    <>
      <PageHead title="Khách hàng" sub="Công nợ tính trực tiếp từ đơn hàng và phiếu thu">
        {can(me, 'SALES') && (
          <Link className="btn gold" href="/quan-tri/khach-hang/moi">
            + Thêm khách
          </Link>
        )}
      </PageHead>

      <form className="filters">
        <div className="field">
          <label htmlFor="search">Tìm</label>
          <input id="search" name="search" defaultValue={sp.search} placeholder="Tên, mã, số điện thoại" />
        </div>
        <div className="field">
          <label htmlFor="priceGroup">Nhóm giá</label>
          <select id="priceGroup" name="priceGroup" defaultValue={sp.priceGroup ?? ''}>
            <option value="">Tất cả</option>
            {Object.entries(PRICE_GROUP).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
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
              <th>Mã</th>
              <th>Tên</th>
              <th>Điện thoại</th>
              <th>Nhóm giá</th>
              <th className="num">Hạn mức</th>
              <th className="num">Đang nợ</th>
              <th className="num">Quá hạn</th>
              <th className="num">Còn được nợ</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link href={`/quan-tri/khach-hang/${c.id}`}>{c.code}</Link>
                </td>
                <td>
                  {c.name} {!c.isActive && <span className="badge red">Ngừng</span>}
                </td>
                <td>{c.phone}</td>
                <td>{PRICE_GROUP[c.priceGroup]}</td>
                <td className="num">{money(c.creditLimit)}</td>
                <td className="num">{money(c.debt.currentDebt)}</td>
                <td className="num" style={Number(c.debt.overdueDebt) > 0 ? { color: 'var(--danger)', fontWeight: 600 } : undefined}>
                  {money(c.debt.overdueDebt)}
                </td>
                <td className="num">{money(c.debt.availableCredit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.items.length === 0 && <Empty>Không có khách phù hợp.</Empty>}
      </div>
      <Pagination page={data.page} pageSize={data.pageSize} total={data.total} basePath="/quan-tri/khach-hang" params={sp} />
    </>
  );
}
