import Link from 'next/link';
import { Empty, PageHead } from '@/components/ui';
import { api, ApiError, qs } from '@/lib/api';
import { date, kg, money, tons, todayIso } from '@/lib/format';
import { can, getMe } from '@/lib/session';

export const metadata = { title: 'Báo cáo' };

// ─────────── Kiểu dữ liệu trả về từ /api/reports ───────────
type GroupBy = 'day' | 'month' | 'customer' | 'product';
interface SalesRow {
  key: string;
  label: string;
  orderCount: number;
  quantityKg: number;
  goodsAmount: string; // chưa thuế
  vatAmount: string;
}
interface Sales {
  from: string;
  to: string;
  rows: SalesRow[];
  totals: {
    orderCount: number;
    quantityKg: number;
    goodsAmount: string;
    shippingFee: string;
    revenue: string; // chưa thuế = tiền hàng + vận chuyển
    vatAmount: string;
    totalPayable: string; // gồm thuế
  };
}
interface Debts {
  asOf: string;
  dueSoonDays: number;
  rows: {
    customerId: number;
    code: string;
    name: string;
    phone: string;
    creditLimit: string;
    total: string;
    notDue: string;
    dueSoon: string;
    overdue1to30: string;
    overdue31to60: string;
    overdueOver60: string;
    oldestDueDate: string | null;
  }[];
  totals: { total: string; notDue: string; dueSoon: string; overdue1to30: string; overdue31to60: string; overdueOver60: string };
  orders: {
    orderId: number;
    code: string;
    customerName: string;
    phone: string;
    dueDate: string;
    outstanding: string;
    daysOverdue: number;
  }[];
}
interface LowStock {
  productId: number;
  code: string;
  name: string;
  availableKg: number;
  minStockKg: number;
}

const GROUP_LABEL: Record<GroupBy, string> = { day: 'Ngày', month: 'Tháng', customer: 'Khách hàng', product: 'Sản phẩm' };

// ─────────── Khoảng ngày nhanh (tính theo giờ VN, dạng YYYY-MM-DD) ───────────
function presets() {
  const today = todayIso();
  const [y, m] = today.split('-').map(Number);
  const iso = (yy: number, mm: number, dd: number) => new Date(Date.UTC(yy, mm - 1, dd)).toISOString().slice(0, 10);
  return [
    { label: 'Tháng này', from: iso(y, m, 1), to: today },
    { label: 'Tháng trước', from: iso(y, m - 1, 1), to: iso(y, m, 0) }, // ngày 0 = ngày cuối tháng trước
    { label: '6 tháng gần đây', from: iso(y, m - 5, 1), to: today },
    { label: 'Năm nay', from: iso(y, 1, 1), to: today },
  ];
}

/** Thanh ngang đơn giản thể hiện tỉ lệ so với dòng lớn nhất (chỉ CSS, không cần thư viện biểu đồ) */
function Bar({ value, max }: { value: number; max: number }) {
  const w = max > 0 ? Math.max(1, Math.round((value / max) * 100)) : 0;
  return (
    <div className="bar" aria-hidden>
      <span style={{ width: `${w}%` }} />
    </div>
  );
}

type SP = { from?: string; to?: string; groupBy?: string };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const me = await getMe();
  if (!can(me, 'ACCOUNTANT')) {
    return (
      <>
        <PageHead title="Báo cáo" />
        <div className="alert alert-info">Báo cáo doanh thu, công nợ chỉ dành cho Kế toán và Chủ.</div>
      </>
    );
  }

  const groupBy: GroupBy = sp.groupBy && sp.groupBy in GROUP_LABEL ? (sp.groupBy as GroupBy) : 'month';
  const period = { from: sp.from, to: sp.to };

  // Gọi song song: bảng chính theo cách nhóm đang chọn, top khách, top sản phẩm, công nợ, tồn thấp
  let main: Sales, byCustomer: Sales, byProduct: Sales, debts: Debts, low: LowStock[];
  try {
    [main, byCustomer, byProduct, debts, low] = await Promise.all([
      api<Sales>(`/reports/sales${qs({ ...period, groupBy })}`),
      api<Sales>(`/reports/sales${qs({ ...period, groupBy: 'customer' })}`),
      api<Sales>(`/reports/sales${qs({ ...period, groupBy: 'product' })}`),
      api<Debts>('/reports/debts?dueSoonDays=7'),
      api<LowStock[]>('/reports/low-stock'),
    ]);
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 400) throw e;
    return (
      <>
        <PageHead title="Báo cáo" />
        <div className="alert alert-error">{e.message}</div>
        <Link className="btn ghost" href="/quan-tri/bao-cao">
          Xem tháng này
        </Link>
      </>
    );
  }

  const t = main.totals;
  const maxAmount = Math.max(0, ...main.rows.map((r) => Number(r.goodsAmount)));
  const overdue = Number(debts.totals.overdue1to30) + Number(debts.totals.overdue31to60) + Number(debts.totals.overdueOver60);
  const exportHref = `/quan-tri/bao-cao/xuat${qs({ from: main.from, to: main.to })}`;

  return (
    <>
      <PageHead
        title="Báo cáo"
        sub={`Doanh thu, sản lượng từ ${date(main.from)} đến ${date(main.to)} · tính theo ngày hoàn tất đơn`}
      >
        {/* Link thường (không phải Link của Next) để trình duyệt tải file */}
        <a className="btn gold" href={exportHref} download>
          Xuất Excel
        </a>
      </PageHead>

      <form className="filters">
        <div className="field">
          <label htmlFor="from">Từ ngày</label>
          <input id="from" name="from" type="date" defaultValue={main.from} />
        </div>
        <div className="field">
          <label htmlFor="to">Đến ngày</label>
          <input id="to" name="to" type="date" defaultValue={main.to} />
        </div>
        <div className="field">
          <label htmlFor="groupBy">Nhóm theo</label>
          <select id="groupBy" name="groupBy" defaultValue={groupBy}>
            {Object.entries(GROUP_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <button className="btn ghost" type="submit">
          Xem
        </button>
        <span className="presets">
          {presets().map((p) => (
            <Link key={p.label} className="btn ghost sm" href={`/quan-tri/bao-cao${qs({ from: p.from, to: p.to, groupBy })}`}>
              {p.label}
            </Link>
          ))}
        </span>
      </form>

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <div className="kpi">
          <div className="kpi-label">Đơn hoàn tất</div>
          <div className="kpi-value">{t.orderCount}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Sản lượng giao</div>
          <div className="kpi-value">{tons(t.quantityKg)}</div>
        </div>
        <div className="kpi warn">
          <div className="kpi-label">Doanh thu chưa thuế (gồm {money(t.shippingFee)} vận chuyển)</div>
          <div className="kpi-value">{money(t.revenue)}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Thuế GTGT · tổng thanh toán {money(t.totalPayable)}</div>
          <div className="kpi-value">{money(t.vatAmount)}</div>
        </div>
      </div>

      <div className="card">
        <h2>Doanh thu, sản lượng theo {GROUP_LABEL[groupBy].toLowerCase()}</h2>
        {main.rows.length === 0 ? (
          <Empty>Không có đơn hoàn tất trong khoảng ngày này.</Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{GROUP_LABEL[groupBy]}</th>
                  <th className="num">{groupBy === 'product' ? 'Số đơn có SP này' : 'Số đơn'}</th>
                  <th className="num">Sản lượng</th>
                  <th className="num">Doanh thu hàng (chưa thuế)</th>
                  <th className="num">Thuế GTGT</th>
                  <th style={{ width: '24%' }} />
                </tr>
              </thead>
              <tbody>
                {main.rows.map((r) => (
                  <tr key={r.key}>
                    <td>
                      {r.label}
                      {(groupBy === 'customer' || groupBy === 'product') && <span className="muted small"> · {r.key}</span>}
                    </td>
                    <td className="num">{r.orderCount}</td>
                    <td className="num">{kg(r.quantityKg)}</td>
                    <td className="num">{money(r.goodsAmount)}</td>
                    <td className="num">{money(r.vatAmount)}</td>
                    <td>
                      <Bar value={Number(r.goodsAmount)} max={maxAmount} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>Tổng</th>
                  {/* Số đơn không trùng; theo sản phẩm thì cộng các dòng sẽ lớn hơn vì một đơn có nhiều sản phẩm */}
                  <th className="num">{t.orderCount}</th>
                  <th className="num">{kg(t.quantityKg)}</th>
                  <th className="num">{money(t.goodsAmount)}</th>
                  <th className="num">{money(t.vatAmount)}</th>
                  <th />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      <div className="grid grid-2">
        <TopTable title="Top 10 khách hàng" data={byCustomer} />
        <TopTable title="Theo sản phẩm" data={byProduct} />
      </div>

      <div className="card">
        <h2>Công nợ theo tuổi nợ</h2>
        <p className="muted small">
          Tính đến {date(debts.asOf)}. Tổng nợ {money(debts.totals.total)}, trong đó quá hạn{' '}
          <strong style={{ color: 'var(--danger)' }}>{money(overdue)}</strong>, đến hạn trong {debts.dueSoonDays} ngày{' '}
          {money(debts.totals.dueSoon)}.
        </p>
        {debts.rows.length === 0 ? (
          <Empty>Không khách nào còn nợ.</Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Khách</th>
                  <th className="num">Tổng nợ</th>
                  <th className="num">Chưa đến hạn</th>
                  <th className="num">Đến hạn ≤ {debts.dueSoonDays} ngày</th>
                  <th className="num">Quá hạn 1–30</th>
                  <th className="num">31–60</th>
                  <th className="num">&gt; 60 ngày</th>
                </tr>
              </thead>
              <tbody>
                {debts.rows.map((r) => (
                  <tr key={r.customerId}>
                    <td>
                      <Link href={`/quan-tri/khach-hang/${r.customerId}`}>{r.name}</Link>
                      <div className="muted small">{r.phone}</div>
                    </td>
                    <td className="num">{money(r.total)}</td>
                    <td className="num">{zeroDash(r.notDue)}</td>
                    <td className="num warn-text">{zeroDash(r.dueSoon)}</td>
                    <td className="num danger-text">{zeroDash(r.overdue1to30)}</td>
                    <td className="num danger-text">{zeroDash(r.overdue31to60)}</td>
                    <td className="num danger-text">{zeroDash(r.overdueOver60)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>Tổng</th>
                  <th className="num">{money(debts.totals.total)}</th>
                  <th className="num">{money(debts.totals.notDue)}</th>
                  <th className="num">{money(debts.totals.dueSoon)}</th>
                  <th className="num">{money(debts.totals.overdue1to30)}</th>
                  <th className="num">{money(debts.totals.overdue31to60)}</th>
                  <th className="num">{money(debts.totals.overdueOver60)}</th>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h2>Đơn cần đòi</h2>
          <p className="muted small">Đơn đã quá hạn hoặc đến hạn trong {debts.dueSoonDays} ngày, hạn sớm nhất trước.</p>
          {debts.orders.length === 0 ? (
            <Empty>Không có đơn nào cần đòi.</Empty>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Đơn</th>
                  <th>Hạn trả</th>
                  <th className="num">Còn nợ</th>
                </tr>
              </thead>
              <tbody>
                {debts.orders.map((o) => (
                  <tr key={o.orderId}>
                    <td>
                      <Link href={`/quan-tri/don-hang/${o.orderId}`}>{o.code}</Link>
                      <div className="muted small">
                        {o.customerName} · {o.phone}
                      </div>
                    </td>
                    <td className="nowrap">
                      {date(o.dueDate)}
                      <div className="small">
                        {o.daysOverdue > 0 ? (
                          <span className="badge red">Quá {o.daysOverdue} ngày</span>
                        ) : o.daysOverdue === 0 ? (
                          <span className="badge gold">Hôm nay</span>
                        ) : (
                          <span className="badge gold">Còn {-o.daysOverdue} ngày</span>
                        )}
                      </div>
                    </td>
                    <td className="num">{money(o.outstanding)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <h2>Tồn kho thấp</h2>
          <p className="muted small">Tồn &quot;có thể bán&quot; (trừ hàng đang giữ cho đơn) dưới mức tối thiểu.</p>
          {low.length === 0 ? (
            <Empty>Không sản phẩm nào dưới mức tối thiểu.</Empty>
          ) : (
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
                    <td className="num danger-text">{kg(s.availableKg)}</td>
                    <td className="num">{kg(s.minStockKg)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}

const zeroDash = (v: string) => (Number(v) === 0 ? '—' : money(v));

/** Bảng top 10 (khách hoặc sản phẩm), đã xếp doanh thu cao xuống thấp từ API */
function TopTable({ title, data }: { title: string; data: Sales }) {
  const rows = data.rows.slice(0, 10);
  const max = Math.max(0, ...rows.map((r) => Number(r.goodsAmount)));
  return (
    <div className="card">
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <Empty>Chưa có dữ liệu.</Empty>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Tên</th>
              <th className="num">Sản lượng</th>
              <th className="num">Doanh thu hàng</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>
                  {r.label}
                  <Bar value={Number(r.goodsAmount)} max={max} />
                </td>
                <td className="num">{tons(r.quantityKg)}</td>
                <td className="num">{money(r.goodsAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
