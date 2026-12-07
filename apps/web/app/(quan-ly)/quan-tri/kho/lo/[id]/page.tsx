import Link from 'next/link';
import { ActionForm, SubmitButton } from '@/components/forms';
import { Empty, PageHead, StatusBadge } from '@/components/ui';
import { api, type Page } from '@/lib/api';
import { MOVEMENT_TYPE, date, dateTime, kg, pct } from '@/lib/format';
import { can, getMe } from '@/lib/session';
import { adjustLot } from '../../actions';

export const metadata = { title: 'Chi tiết lô' };

interface LotDetail {
  id: number;
  code: string;
  productionDate: string;
  expiryDate: string | null;
  fatPct: string | null;
  starchPct: string | null;
  moisturePct: string | null;
  receivedKg: number;
  onHandKg: number;
  reservedKg: number;
  availableKg: number;
  receivedAt: string;
  note: string | null;
  product: { code: string; name: string; fatPct: string | null; starchPct: string | null; moisturePct: string | null };
  receivedBy: { fullName: string } | null;
  movements: {
    id: string;
    type: string;
    qtyKg: number;
    note: string | null;
    createdAt: string;
    order: { code: string } | null;
    createdBy: { fullName: string } | null;
  }[];
  deliveryLines: {
    id: number;
    qtyKg: number;
    delivery: {
      code: string;
      weighedAt: string;
      vehiclePlate: string;
      order: { code: string; customer: { code: string; name: string } };
    };
  }[];
}

interface Adjustment {
  id: number;
  systemKg: number;
  countedKg: number;
  deltaKg: number;
  reason: string;
  status: string;
  requestedAt: string;
  requestedBy: { fullName: string };
  reviewNote: string | null;
}

export default async function LotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [me, lot, adjustments] = await Promise.all([
    getMe(),
    api<LotDetail>(`/lots/${id}`),
    api<Page<Adjustment>>(`/stock-adjustments?lotId=${id}&pageSize=20`),
  ]);
  const p = lot.product;

  return (
    <>
      <PageHead title={`Lô ${lot.code}`} sub={`${p.name} (${p.code})`} />

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <div className="kpi">
          <div className="kpi-label">Đã nhập</div>
          <div className="kpi-value">{kg(lot.receivedKg)}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Thực có</div>
          <div className="kpi-value">{kg(lot.onHandKg)}</div>
        </div>
        <div className="kpi warn">
          <div className="kpi-label">Đang giữ cho đơn</div>
          <div className="kpi-value">{kg(lot.reservedKg)}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label">Có thể bán</div>
          <div className="kpi-value">{kg(lot.availableKg)}</div>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h2>Thông tin lô</h2>
          <dl className="dl">
            <dt>Ngày sản xuất</dt>
            <dd>{date(lot.productionDate)}</dd>
            <dt>Hạn dùng</dt>
            <dd>{date(lot.expiryDate)}</dd>
            <dt>Độ béo</dt>
            <dd>
              {pct(lot.fatPct)} <span className="muted">(cam kết {pct(p.fatPct)})</span>
            </dd>
            <dt>Tinh bột</dt>
            <dd>
              {pct(lot.starchPct)} <span className="muted">(cam kết {pct(p.starchPct)})</span>
            </dd>
            <dt>Độ ẩm</dt>
            <dd>
              {pct(lot.moisturePct)} <span className="muted">(tối đa {pct(p.moisturePct)})</span>
            </dd>
            <dt>Nhập lúc</dt>
            <dd>
              {dateTime(lot.receivedAt)} · {lot.receivedBy?.fullName ?? '—'}
            </dd>
            <dt>Ghi chú</dt>
            <dd>{lot.note ?? '—'}</dd>
          </dl>
        </div>

        {can(me, 'WAREHOUSE') && (
          <div className="card">
            <h2>Kiểm kê lô</h2>
            <p className="muted small">Nhập số kg đếm/cân được thực tế. Hệ thống tự tính chênh lệch so với {kg(lot.onHandKg)}.</p>
            <ActionForm action={adjustLot.bind(null, lot.id)}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="countedKg">Số kg thực tế</label>
                  <input id="countedKg" name="countedKg" type="number" min={0} required />
                </div>
                <div className="field wide">
                  <label htmlFor="reason">Lý do</label>
                  <input id="reason" name="reason" required minLength={3} placeholder="vd: hao hụt độ ẩm, bao rách" />
                </div>
              </div>
              <SubmitButton>Gửi phiếu kiểm kê</SubmitButton>
            </ActionForm>
          </div>
        )}
      </div>

      <div className="card">
        <h2>Truy xuất: đã giao cho ai</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Phiếu giao</th>
                <th>Cân lúc</th>
                <th>Xe</th>
                <th>Đơn</th>
                <th>Khách</th>
                <th className="num">Khối lượng</th>
              </tr>
            </thead>
            <tbody>
              {lot.deliveryLines.map((d) => (
                <tr key={d.id}>
                  <td>{d.delivery.code}</td>
                  <td>{dateTime(d.delivery.weighedAt)}</td>
                  <td>{d.delivery.vehiclePlate}</td>
                  <td>{d.delivery.order.code}</td>
                  <td>{d.delivery.order.customer.name}</td>
                  <td className="num">{kg(d.qtyKg)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {lot.deliveryLines.length === 0 && <Empty>Lô chưa giao cho khách nào.</Empty>}
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h2>Lịch sử kho của lô</h2>
          <table>
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Loại</th>
                <th className="num">Kg</th>
                <th>Đơn / ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {lot.movements.map((m) => (
                <tr key={m.id}>
                  <td className="nowrap">{dateTime(m.createdAt)}</td>
                  <td>{MOVEMENT_TYPE[m.type]}</td>
                  <td className="num">{m.qtyKg.toLocaleString('vi-VN')}</td>
                  <td className="small">{m.order?.code ?? m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h2>Phiếu kiểm kê của lô</h2>
          <table>
            <thead>
              <tr>
                <th>Ngày</th>
                <th className="num">Chênh lệch</th>
                <th>Lý do</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {adjustments.items.map((a) => (
                <tr key={a.id}>
                  <td className="nowrap">{dateTime(a.requestedAt)}</td>
                  <td className="num">
                    {a.deltaKg > 0 ? '+' : ''}
                    {kg(a.deltaKg)}
                  </td>
                  <td className="small">{a.reason}</td>
                  <td>
                    <StatusBadge status={a.status} kind="adjustment" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {adjustments.items.length === 0 && <Empty>Chưa có phiếu kiểm kê.</Empty>}
          <p className="small">
            <Link href="/quan-tri/kho/kiem-ke">Xem tất cả phiếu kiểm kê →</Link>
          </p>
        </div>
      </div>
    </>
  );
}
