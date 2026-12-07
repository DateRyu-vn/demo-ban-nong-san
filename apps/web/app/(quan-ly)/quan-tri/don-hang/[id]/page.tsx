import Link from 'next/link';
import { ActionForm, SubmitButton } from '@/components/forms';
import { Empty, PageHead, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { PAYMENT_METHOD, PRICE_GROUP, date, dateTime, kg, money, todayIso } from '@/lib/format';
import { can, getMe } from '@/lib/session';
import { addPayment, cancelOrder, completeOrder, confirmOrder, createDelivery } from '../actions';

export const metadata = { title: 'Chi tiết đơn hàng' };

interface OrderDetail {
  id: number;
  code: string;
  status: string;
  deliveryAddress: string | null;
  subtotalAmount: string;
  vatAmount: string;
  shippingFee: string;
  totalAmount: string;
  paidAmount: string;
  outstanding: string;
  orderedAt: string;
  confirmedAt: string | null;
  completedAt: string | null;
  dueDate: string | null;
  creditApprovedAt: string | null;
  cancelReason: string | null;
  note: string | null;
  customer: { id: number; code: string; name: string; phone: string; priceGroup: string; paymentTermDays: number };
  quote: { id: number; code: string } | null;
  createdBy: { fullName: string };
  creditApprovedBy: { fullName: string } | null;
  items: {
    id: number;
    quantityKg: number;
    deliveredKg: number;
    pricePerTon: string;
    lineAmount: string;
    vatRate: number;
    vatAmount: string;
    product: { code: string; name: string };
    allocations: { id: number; reservedKg: number; lot: { code: string } }[];
  }[];
  deliveries: {
    id: number;
    code: string;
    vehiclePlate: string;
    driverName: string | null;
    grossKg: number;
    tareKg: number;
    netKg: number;
    weighedAt: string;
    lines: { id: number; orderItemId: number; qtyKg: number; lot: { code: string } }[];
  }[];
  // Phần tiền của từng phiếu thu đã gạch vào đơn này (một phiếu thu có thể trả cho nhiều đơn)
  paymentAllocations: {
    id: number;
    amount: string;
    payment: { id: number; code: string; amount: string; method: string; reference: string | null; paidAt: string };
  }[];
}

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [me, o] = await Promise.all([getMe(), api<OrderDetail>(`/orders/${id}`)]);
  const s = o.status;
  const itemName = (itemId: number) => o.items.find((i) => i.id === itemId)?.product.name;

  return (
    <>
      <PageHead
        title={`Đơn ${o.code}`}
        sub={
          <>
            <StatusBadge status={s} kind="order" /> · <Link href={`/quan-tri/khach-hang/${o.customer.id}`}>{o.customer.name}</Link> (
            {PRICE_GROUP[o.customer.priceGroup]})
          </>
        }
      >
        {can(me, 'WAREHOUSE') && s === 'DELIVERING' && (
          <ActionForm
            action={completeOrder.bind(null, o.id)}
            confirm="Hoàn tất đơn? Phần hàng chưa giao sẽ được trả lại kho, tiền tính theo khối lượng đã cân."
          >
            <SubmitButton className="btn gold">Hoàn tất đơn</SubmitButton>
          </ActionForm>
        )}
      </PageHead>

      {s === 'CANCELLED' && <p className="alert alert-error">Đã huỷ: {o.cancelReason}</p>}
      {o.creditApprovedBy && (
        <p className="alert alert-info">
          Chủ {o.creditApprovedBy.fullName} đã duyệt vượt hạn mức công nợ lúc {dateTime(o.creditApprovedAt)}.
        </p>
      )}

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <div className="kpi">
          <div className="kpi-label">Tổng thanh toán (gồm VAT)</div>
          <div className="kpi-value">{money(o.totalAmount)}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Đã thu</div>
          <div className="kpi-value">{money(o.paidAmount)}</div>
        </div>
        <div className={`kpi ${Number(o.outstanding) > 0 && s === 'COMPLETED' ? 'warn' : ''}`}>
          <div className="kpi-label">Còn phải thu</div>
          <div className="kpi-value">{money(o.outstanding)}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Hạn trả ({o.customer.paymentTermDays} ngày)</div>
          <div className="kpi-value">{date(o.dueDate)}</div>
        </div>
      </div>

      <div className="card">
        <h2>Hàng đặt</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th className="num">Đặt</th>
                <th className="num">Đã giao (cân)</th>
                <th className="num">Giá / tấn</th>
                <th className="num">Thành tiền</th>
                <th className="num">VAT</th>
                <th>Lô đang giữ</th>
              </tr>
            </thead>
            <tbody>
              {o.items.map((i) => (
                <tr key={i.id}>
                  <td>{i.product.name}</td>
                  <td className="num">{kg(i.quantityKg)}</td>
                  <td className="num">{kg(i.deliveredKg)}</td>
                  <td className="num">{money(i.pricePerTon)}</td>
                  <td className="num">{money(i.lineAmount)}</td>
                  <td className="num">
                    {money(i.vatAmount)}
                    <div className="muted small">{i.vatRate}%</div>
                  </td>
                  <td className="small">
                    {i.allocations
                      .filter((a) => a.reservedKg > 0)
                      .map((a) => `${a.lot.code}: ${kg(a.reservedKg)}`)
                      .join(' · ') || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th colSpan={4}>Tiền hàng chưa thuế · thuế GTGT</th>
                <th className="num">{money(o.subtotalAmount)}</th>
                <th className="num">{money(o.vatAmount)}</th>
                <th />
              </tr>
              <tr>
                <th colSpan={5}>Phí vận chuyển (không tính thuế)</th>
                <th className="num">{money(o.shippingFee)}</th>
                <th />
              </tr>
              <tr>
                <th colSpan={5}>Tổng thanh toán</th>
                <th className="num">{money(o.totalAmount)}</th>
                <th />
              </tr>
            </tfoot>
          </table>
        </div>
        <dl className="dl" style={{ marginTop: 12 }}>
          <dt>Giao đến</dt>
          <dd>{o.deliveryAddress ?? '—'}</dd>
          <dt>Người tạo</dt>
          <dd>
            {o.createdBy.fullName}, {dateTime(o.orderedAt)}
            {o.quote && (
              <>
                {' '}
                · từ báo giá <Link href={`/quan-tri/bao-gia/${o.quote.id}`}>{o.quote.code}</Link>
              </>
            )}
          </dd>
          <dt>Xác nhận lúc</dt>
          <dd>{dateTime(o.confirmedAt)}</dd>
          <dt>Hoàn tất lúc</dt>
          <dd>{dateTime(o.completedAt)}</dd>
          <dt>Ghi chú</dt>
          <dd>{o.note ?? '—'}</dd>
        </dl>
      </div>

      {can(me, 'SALES') && (s === 'PENDING' || s === 'CONFIRMED') && (
        <div className="grid grid-2">
          {s === 'PENDING' ? (
            <div className="card">
              <h2>Xác nhận đơn</h2>
              <p className="muted small">Kiểm tra hạn mức công nợ của khách, rồi giữ hàng theo lô cũ trước (FIFO).</p>
              <ActionForm action={confirmOrder.bind(null, o.id)}>
                {can(me) && (
                  <label className="check" style={{ marginBottom: 10 }}>
                    <input type="checkbox" name="overrideCredit" /> Duyệt dù vượt hạn mức (chỉ Chủ, có ghi nhật ký)
                  </label>
                )}
                <SubmitButton>Xác nhận, giữ hàng</SubmitButton>
              </ActionForm>
            </div>
          ) : (
            <div />
          )}
          <div className="card">
            <h2>Huỷ đơn</h2>
            <ActionForm action={cancelOrder.bind(null, o.id)} confirm="Huỷ đơn này?">
              <div className="field" style={{ marginBottom: 10 }}>
                <label htmlFor="reason">Lý do</label>
                <input id="reason" name="reason" required minLength={3} />
              </div>
              <SubmitButton className="btn danger">Huỷ đơn</SubmitButton>
            </ActionForm>
          </div>
        </div>
      )}

      {can(me, 'WAREHOUSE') && (s === 'CONFIRMED' || s === 'DELIVERING') && (
        <div className="card">
          <h2>Phiếu giao, cân xe</h2>
          <p className="muted small">
            Khối lượng hàng = cân xe có hàng − cân xe rỗng, phải bằng tổng các dòng bên dưới. Mỗi dòng được giao vượt tối đa 5%.
          </p>
          <ActionForm action={createDelivery.bind(null, o.id, o.items.map((i) => i.id))}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="vehiclePlate">Biển số xe</label>
                <input id="vehiclePlate" name="vehiclePlate" required placeholder="65C-123.45" />
              </div>
              <div className="field">
                <label htmlFor="driverName">Tài xế</label>
                <input id="driverName" name="driverName" />
              </div>
              <div className="field">
                <label htmlFor="grossKg">Cân xe có hàng (kg)</label>
                <input id="grossKg" name="grossKg" type="number" min={1} required />
              </div>
              <div className="field">
                <label htmlFor="tareKg">Cân xe rỗng (kg)</label>
                <input id="tareKg" name="tareKg" type="number" min={1} required />
              </div>
              {o.items.map((i) => (
                <div className="field" key={i.id}>
                  <label htmlFor={`qty_${i.id}`}>
                    {i.product.name} (còn {kg(Math.max(0, i.quantityKg - i.deliveredKg))})
                  </label>
                  <input id={`qty_${i.id}`} name={`qty_${i.id}`} type="number" min={0} />
                </div>
              ))}
              <div className="field wide">
                <label htmlFor="note">Ghi chú</label>
                <input id="note" name="note" />
              </div>
            </div>
            <SubmitButton>Lưu phiếu giao</SubmitButton>
          </ActionForm>
        </div>
      )}

      <div className="grid grid-2">
        <div className="card">
          <h2>Các chuyến giao</h2>
          {o.deliveries.map((d) => (
            <div key={d.id} style={{ borderTop: '1px solid var(--border)', padding: '8px 0' }}>
              <b>{d.code}</b> · xe {d.vehiclePlate}
              {d.driverName && ` (${d.driverName})`} · {dateTime(d.weighedAt)}
              <div className="small muted">
                Cân: {kg(d.grossKg)} − {kg(d.tareKg)} = <b>{kg(d.netKg)}</b>
              </div>
              <div className="small">
                {d.lines.map((l) => `${itemName(l.orderItemId)} · lô ${l.lot.code}: ${kg(l.qtyKg)}`).join(' | ')}
              </div>
            </div>
          ))}
          {o.deliveries.length === 0 && <Empty>Chưa có chuyến giao.</Empty>}
        </div>

        <div className="card">
          <h2>Phiếu thu</h2>
          <table>
            <tbody>
              {o.paymentAllocations.map(({ id, amount, payment: p }) => (
                <tr key={id}>
                  <td>
                    <Link href={`/quan-tri/thu-tien/${p.id}`}>{p.code}</Link>
                  </td>
                  <td>{date(p.paidAt)}</td>
                  <td>
                    {PAYMENT_METHOD[p.method]}
                    {p.reference && <div className="muted small">{p.reference}</div>}
                  </td>
                  <td className="num">
                    {money(amount)}
                    {amount !== p.amount && <div className="muted small">phiếu {money(p.amount)}, gạch nhiều đơn</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {o.paymentAllocations.length === 0 && <Empty>Chưa thu tiền.</Empty>}

          {can(me, 'ACCOUNTANT') && s === 'COMPLETED' && Number(o.outstanding) > 0 && (
            <>
              <h3 style={{ marginTop: 14 }}>Ghi phiếu thu cho đơn này</h3>
              <p className="muted small">
                Khách trả một lần cho nhiều đơn?{' '}
                <Link href={`/quan-tri/thu-tien/moi?customerId=${o.customer.id}`}>Lập phiếu thu gạch nợ nhiều đơn</Link>
              </p>
              <ActionForm action={addPayment.bind(null, o.id)}>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="amount">Số tiền (đ)</label>
                    <input id="amount" name="amount" type="number" min={1} max={Number(o.outstanding)} defaultValue={o.outstanding} required />
                  </div>
                  <div className="field">
                    <label htmlFor="method">Hình thức</label>
                    <select id="method" name="method">
                      {Object.entries(PAYMENT_METHOD).map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="paidAt">Ngày thu</label>
                    <input id="paidAt" name="paidAt" type="date" max={todayIso()} defaultValue={todayIso()} />
                  </div>
                  <div className="field">
                    <label htmlFor="reference">Số giao dịch</label>
                    <input id="reference" name="reference" />
                  </div>
                </div>
                <SubmitButton className="btn gold">Lưu phiếu thu</SubmitButton>
              </ActionForm>
            </>
          )}
        </div>
      </div>
    </>
  );
}
