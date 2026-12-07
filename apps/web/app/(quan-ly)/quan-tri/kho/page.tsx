import Link from 'next/link';
import { PageHead } from '@/components/ui';
import { api } from '@/lib/api';
import { date, kg } from '@/lib/format';
import { can, getMe } from '@/lib/session';

export const metadata = { title: 'Tồn kho' };

interface StockRow {
  productId: number;
  code: string;
  name: string;
  minStockKg: number;
  onHandKg: number;
  reservedKg: number;
  expiredKg: number;
  availableKg: number;
  lotCount: number;
  nearestExpiry: string | null;
  lowStock: boolean;
}

export default async function StockPage() {
  const [me, rows, settings] = await Promise.all([
    getMe(),
    api<StockRow[]>('/stock'),
    api<{ key: string; value: boolean }[]>('/settings'),
  ]);
  const blockExpired = settings.find((s) => s.key === 'blockExpiredLots')?.value;

  return (
    <>
      <PageHead title="Tồn kho" sub="Có thể bán = thực có − đang giữ cho đơn" >
        {can(me, 'WAREHOUSE') && (
          <Link className="btn gold" href="/quan-tri/kho/nhap">
            + Nhập lô
          </Link>
        )}
      </PageHead>
      <p className="alert alert-info">
        {blockExpired
          ? 'Đang CHẶN bán lô quá hạn: hàng quá hạn không tính vào "có thể bán".'
          : 'Đang CHO PHÉP bán lô quá hạn (Chủ đổi ở trang Cài đặt).'}
      </p>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Sản phẩm</th>
              <th className="num">Thực có</th>
              <th className="num">Đang giữ</th>
              <th className="num">Quá hạn</th>
              <th className="num">Có thể bán</th>
              <th className="num">Tối thiểu</th>
              <th className="num">Số lô</th>
              <th>Hạn gần nhất</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.productId}>
                <td>
                  <Link href={`/quan-tri/kho/lo?productId=${r.productId}`}>{r.name}</Link>
                  <div className="muted small">{r.code}</div>
                </td>
                <td className="num">{kg(r.onHandKg)}</td>
                <td className="num">{kg(r.reservedKg)}</td>
                <td className="num" style={r.expiredKg > 0 ? { color: 'var(--danger)' } : undefined}>
                  {kg(r.expiredKg)}
                </td>
                <td className="num" style={{ fontWeight: 600 }}>
                  {kg(r.availableKg)} {r.lowStock && <span className="badge red">thấp</span>}
                </td>
                <td className="num">{kg(r.minStockKg)}</td>
                <td className="num">{r.lotCount}</td>
                <td>{date(r.nearestExpiry)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
