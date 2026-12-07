import Link from 'next/link';
import { Empty, PageHead, Pagination } from '@/components/ui';
import { api, qs, type Page } from '@/lib/api';
import { date, kg, pct } from '@/lib/format';
import type { Product } from '@/lib/types';

export const metadata = { title: 'Lô hàng' };

interface LotRow {
  id: number;
  code: string;
  productionDate: string;
  expiryDate: string | null;
  fatPct: string | null;
  moisturePct: string | null;
  receivedKg: number;
  onHandKg: number;
  reservedKg: number;
  availableKg: number;
  isExpired: boolean;
  product: { code: string; name: string };
}

const STATUSES: Record<string, string> = {
  in_stock: 'Còn hàng',
  expiring: 'Sắp hết hạn (14 ngày)',
  expired: 'Quá hạn, còn hàng',
  empty: 'Đã hết',
  all: 'Tất cả',
};

type SP = { productId?: string; status?: string; page?: string };

export default async function LotsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const [data, products] = await Promise.all([
    api<Page<LotRow>>(`/lots${qs({ ...sp, pageSize: 25 })}`),
    api<Page<Product>>('/products?pageSize=100'),
  ]);

  return (
    <>
      <PageHead title="Lô hàng" sub="Xếp theo ngày sản xuất: lô cũ trước (thứ tự xuất FIFO)" />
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
          <label htmlFor="status">Tình trạng</label>
          <select id="status" name="status" defaultValue={sp.status ?? 'in_stock'}>
            {Object.entries(STATUSES).map(([v, l]) => (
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
              <th>Mã lô</th>
              <th>Sản phẩm</th>
              <th>Ngày SX</th>
              <th>Hạn dùng</th>
              <th className="num">Béo</th>
              <th className="num">Ẩm</th>
              <th className="num">Đã nhập</th>
              <th className="num">Thực có</th>
              <th className="num">Đang giữ</th>
              <th className="num">Có thể bán</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((l) => (
              <tr key={l.id}>
                <td className="nowrap">
                  <Link href={`/quan-tri/kho/lo/${l.id}`}>{l.code}</Link>
                </td>
                <td>{l.product.name}</td>
                <td>{date(l.productionDate)}</td>
                <td>
                  {date(l.expiryDate)} {l.isExpired && <span className="badge red">quá hạn</span>}
                </td>
                <td className="num">{pct(l.fatPct)}</td>
                <td className="num">{pct(l.moisturePct)}</td>
                <td className="num">{kg(l.receivedKg)}</td>
                <td className="num">{kg(l.onHandKg)}</td>
                <td className="num">{kg(l.reservedKg)}</td>
                <td className="num">{kg(l.availableKg)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.items.length === 0 && <Empty>Không có lô phù hợp.</Empty>}
      </div>
      <Pagination page={data.page} pageSize={data.pageSize} total={data.total} basePath="/quan-tri/kho/lo" params={sp} />
    </>
  );
}
