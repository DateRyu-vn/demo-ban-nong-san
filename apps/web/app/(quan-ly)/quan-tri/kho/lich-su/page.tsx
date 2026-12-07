import Link from 'next/link';
import { Empty, PageHead, Pagination } from '@/components/ui';
import { api, qs, type Page } from '@/lib/api';
import { MOVEMENT_TYPE, dateTime } from '@/lib/format';
import type { Product } from '@/lib/types';

export const metadata = { title: 'Lịch sử kho' };

interface Row {
  id: string;
  lotId: number;
  orderId: number | null;
  type: string;
  qtyKg: number;
  note: string | null;
  createdAt: string;
  lot: { code: string; product: { name: string } };
  order: { code: string } | null;
  delivery: { code: string } | null;
  createdBy: { fullName: string } | null;
}

type SP = { productId?: string; type?: string; from?: string; to?: string; page?: string };

export default async function MovementsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const [data, products] = await Promise.all([
    api<Page<Row>>(`/stock-movements${qs({ ...sp, pageSize: 30 })}`),
    api<Page<Product>>('/products?pageSize=100'),
  ]);

  return (
    <>
      <PageHead title="Lịch sử kho" sub="Mọi thay đổi tồn đều ghi một dòng ở đây, không sửa, không xoá" />
      <form className="filters">
        <div className="field">
          <label htmlFor="productId">Sản phẩm</label>
          <select id="productId" name="productId" defaultValue={sp.productId ?? ''}>
            <option value="">Tất cả</option>
            {products.items.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="type">Loại</label>
          <select id="type" name="type" defaultValue={sp.type ?? ''}>
            <option value="">Tất cả</option>
            {Object.entries(MOVEMENT_TYPE).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="from">Từ ngày</label>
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
              <th>Thời gian</th>
              <th>Loại</th>
              <th>Lô</th>
              <th>Sản phẩm</th>
              <th className="num">Kg</th>
              <th>Chứng từ</th>
              <th>Người thực hiện</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((m) => (
              <tr key={m.id}>
                <td className="nowrap">{dateTime(m.createdAt)}</td>
                <td>{MOVEMENT_TYPE[m.type]}</td>
                <td className="nowrap">
                  <Link href={`/quan-tri/kho/lo/${m.lotId}`}>{m.lot.code}</Link>
                </td>
                <td>{m.lot.product.name}</td>
                <td className="num">{m.qtyKg.toLocaleString('vi-VN')}</td>
                <td className="small">
                  {m.order && <Link href={`/quan-tri/don-hang/${m.orderId}`}>{m.order.code}</Link>}
                  {m.delivery && ` · ${m.delivery.code}`}
                  {!m.order && m.note}
                </td>
                <td>{m.createdBy?.fullName ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.items.length === 0 && <Empty>Không có dòng nào.</Empty>}
      </div>
      <Pagination page={data.page} pageSize={data.pageSize} total={data.total} basePath="/quan-tri/kho/lich-su" params={sp} />
    </>
  );
}
