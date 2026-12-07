import Link from 'next/link';
import { PageHead, StatusBadge } from '@/components/ui';
import { api, type Page } from '@/lib/api';
import { dateTime, kg, money } from '@/lib/format';
import { getMe, ROLE_LABEL } from '@/lib/session';

export const metadata = { title: 'Tổng quan' };

interface StockRow {
  productId: number;
  code: string;
  name: string;
  availableKg: number;
  minStockKg: number;
  lowStock: boolean;
}
interface CustomerRow {
  id: number;
  code: string;
  name: string;
  debt: { currentDebt: string; overdueDebt: string; dueSoonDebt: string };
}
interface OrderRow {
  id: number;
  code: string;
  status: string;
  orderedAt: string;
  totalAmount: string;
  customer: { name: string };
}

export default async function Dashboard() {
  // Gọi song song các API cần cho trang tổng quan
  const [me, stock, customers, pending, delivering, requests, adjustments, recent] = await Promise.all([
    getMe(),
    api<StockRow[]>('/stock'),
    api<Page<CustomerRow>>('/customers?pageSize=100'),
    api<Page<OrderRow>>('/orders?status=PENDING&pageSize=1'),
    api<Page<OrderRow>>('/orders?status=DELIVERING&pageSize=1'),
    api<Page<unknown>>('/quote-requests?status=NEW&pageSize=1'),
    api<Page<unknown>>('/stock-adjustments?status=PENDING&pageSize=1'),
    api<Page<OrderRow>>('/orders?pageSize=8'),
  ]);

  const sum = (f: (c: CustomerRow) => string) => customers.items.reduce((s, c) => s + Number(f(c)), 0);
  const overdue = customers.items
    .filter((c) => Number(c.debt.overdueDebt) > 0)
    .sort((a, b) => Number(b.debt.overdueDebt) - Number(a.debt.overdueDebt))
    .slice(0, 6);
  const low = stock.filter((s) => s.lowStock);

  return (
    <>
      <PageHead title="Tổng quan" sub={`Xin chào ${me.fullName} (${ROLE_LABEL[me.role]})`} />

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <Link href="/quan-tri/bao-gia" className="kpi warn">
          <div className="kpi-label">Yêu cầu báo giá mới</div>
          <div className="kpi-value">{requests.total}</div>
        </Link>
        <Link href="/quan-tri/don-hang?status=PENDING" className="kpi warn">
          <div className="kpi-label">Đơn chờ xác nhận</div>
          <div className="kpi-value">{pending.total}</div>
        </Link>
        <Link href="/quan-tri/don-hang?status=DELIVERING" className="kpi">
          <div className="kpi-label">Đơn đang giao</div>
          <div className="kpi-value">{delivering.total}</div>
        </Link>
        <Link href="/quan-tri/kho/kiem-ke" className="kpi warn">
          <div className="kpi-label">Phiếu kiểm kê chờ duyệt</div>
          <div className="kpi-value">{adjustments.total}</div>
        </Link>
        <Link href="/quan-tri/khach-hang" className="kpi">
          <div className="kpi-label">Tổng công nợ</div>
          <div className="kpi-value">{money(sum((c) => c.debt.currentDebt))}</div>
        </Link>
        <Link href="/quan-tri/khach-hang" className="kpi danger">
          <div className="kpi-label">Công nợ quá hạn</div>
          <div className="kpi-value">{money(sum((c) => c.debt.overdueDebt))}</div>
        </Link>
        <Link href="/quan-tri/khach-hang" className="kpi warn">
          <div className="kpi-label">Đến hạn trong 7 ngày</div>
          <div className="kpi-value">{money(sum((c) => c.debt.dueSoonDebt))}</div>
        </Link>
        <Link href="/quan-tri/kho" className="kpi danger">
          <div className="kpi-label">Sản phẩm tồn thấp</div>
          <div className="kpi-value">{low.length}</div>
        </Link>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h2>Khách nợ quá hạn nhiều nhất</h2>
          <table>
            <thead>
              <tr>
                <th>Khách</th>
                <th className="num">Quá hạn</th>
                <th className="num">Tổng nợ</th>
              </tr>
            </thead>
            <tbody>
              {overdue.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/quan-tri/khach-hang/${c.id}`}>{c.name}</Link>
                  </td>
                  <td className="num" style={{ color: 'var(--danger)' }}>
                    {money(c.debt.overdueDebt)}
                  </td>
                  <td className="num">{money(c.debt.currentDebt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h2>Tồn kho thấp</h2>
          <table>
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th className="num">Có thể bán</th>
                <th className="num">Tối thiểu</th>
              </tr>
            </thead>
            <tbody>
              {low.map((s) => (
                <tr key={s.productId}>
                  <td>{s.name}</td>
                  <td className="num" style={{ color: 'var(--danger)' }}>
                    {kg(s.availableKg)}
                  </td>
                  <td className="num">{kg(s.minStockKg)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2>Đơn hàng gần đây</h2>
        <table>
          <thead>
            <tr>
              <th>Mã đơn</th>
              <th>Khách</th>
              <th>Ngày đặt</th>
              <th>Trạng thái</th>
              <th className="num">Tổng tiền</th>
            </tr>
          </thead>
          <tbody>
            {recent.items.map((o) => (
              <tr key={o.id}>
                <td>
                  <Link href={`/quan-tri/don-hang/${o.id}`}>{o.code}</Link>
                </td>
                <td>{o.customer.name}</td>
                <td>{dateTime(o.orderedAt)}</td>
                <td>
                  <StatusBadge status={o.status} kind="order" />
                </td>
                <td className="num">{money(o.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
