import Link from 'next/link';
import { Empty, PageHead, Pagination } from '@/components/ui';
import { api, qs, type Page } from '@/lib/api';
import { CATEGORY, PRICE_GROUP, SALE_UNIT, money } from '@/lib/format';
import { can, getMe } from '@/lib/session';
import type { CurrentPrice, Product } from '@/lib/types';

export const metadata = { title: 'Sản phẩm, bảng giá' };

type SP = { search?: string; category?: string; active?: string; page?: string };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const [me, data, prices] = await Promise.all([
    getMe(),
    api<Page<Product>>(`/products${qs({ ...sp, pageSize: 20 })}`),
    api<CurrentPrice[]>('/prices/current'),
  ]);
  const groups = Object.keys(PRICE_GROUP);
  const priceOf = (productId: number, g: string) =>
    prices.find((p) => p.productId === productId && p.priceGroup === g)?.pricePerTon;

  return (
    <>
      <PageHead title="Sản phẩm, bảng giá" sub="Giá đang áp dụng hôm nay theo nhóm khách (đ/tấn)">
        {can(me, 'SALES') && (
          <Link className="btn gold" href="/quan-tri/san-pham/moi">
            + Thêm sản phẩm
          </Link>
        )}
      </PageHead>

      <form className="filters">
        <div className="field">
          <label htmlFor="search">Tìm</label>
          <input id="search" name="search" defaultValue={sp.search} placeholder="Tên hoặc mã" />
        </div>
        <div className="field">
          <label htmlFor="category">Loại</label>
          <select id="category" name="category" defaultValue={sp.category ?? ''}>
            <option value="">Tất cả</option>
            {Object.entries(CATEGORY).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="active">Trạng thái</label>
          <select id="active" name="active" defaultValue={sp.active ?? ''}>
            <option value="">Tất cả</option>
            <option value="true">Đang bán</option>
            <option value="false">Ngừng bán</option>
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
              <th>Loại</th>
              <th>Bán theo</th>
              {groups.map((g) => (
                <th key={g} className="num">
                  {PRICE_GROUP[g]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.items.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link href={`/quan-tri/san-pham/${p.id}`}>{p.code}</Link>
                </td>
                <td>
                  {p.name} {!p.isActive && <span className="badge red">Ngừng bán</span>}
                </td>
                <td>{CATEGORY[p.category]}</td>
                <td>{SALE_UNIT[p.saleUnit]}</td>
                {groups.map((g) => (
                  <td key={g} className="num">
                    {money(priceOf(p.id, g))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {data.items.length === 0 && <Empty>Không có sản phẩm phù hợp.</Empty>}
      </div>
      <Pagination page={data.page} pageSize={data.pageSize} total={data.total} basePath="/quan-tri/san-pham" params={sp} />
    </>
  );
}
