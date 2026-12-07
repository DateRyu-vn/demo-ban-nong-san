import { ActionForm, SubmitButton } from '@/components/forms';
import { PageHead } from '@/components/ui';
import { api } from '@/lib/api';
import { CATEGORY, PRICE_GROUP, SALE_UNIT, date, kg, money, pct, todayIso } from '@/lib/format';
import { can, getMe } from '@/lib/session';
import type { CurrentPrice, Product } from '@/lib/types';
import { changePrice, updateProduct } from '../actions';
import { ProductFields } from '../product-fields';

export const metadata = { title: 'Chi tiết sản phẩm' };

interface Detail extends Product {
  currentPrices: CurrentPrice[];
  priceHistory: {
    id: number;
    priceGroup: string;
    pricePerTon: string;
    effectiveFrom: string;
    note: string | null;
    createdBy: { fullName: string } | null;
  }[];
}

export default async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [me, p] = await Promise.all([getMe(), api<Detail>(`/products/${id}`)]);
  const today = todayIso();

  return (
    <>
      <PageHead title={p.name} sub={`${p.code} · ${CATEGORY[p.category]}`} />

      <div className="grid grid-2">
        <div className="card">
          <h2>Thông tin</h2>
          <dl className="dl">
            <dt>Bán theo</dt>
            <dd>
              {SALE_UNIT[p.saleUnit]} ({kg(p.kgPerUnit)} / đơn vị)
            </dd>
            <dt>Giá niêm yết</dt>
            <dd>
              {money(p.listPricePerTon)} / tấn, chưa VAT (thuế suất {p.vatRate}%)
            </dd>
            <dt>Chỉ tiêu cam kết</dt>
            <dd>
              Béo {pct(p.fatPct)} · Tinh bột {pct(p.starchPct)} · Ẩm tối đa {pct(p.moisturePct)}
            </dd>
            <dt>Tồn tối thiểu</dt>
            <dd>{kg(p.minStockKg)}</dd>
            <dt>Trạng thái</dt>
            <dd>{p.isActive ? <span className="badge green">Đang bán</span> : <span className="badge red">Ngừng bán</span>}</dd>
          </dl>
        </div>

        <div className="card">
          <h2>Giá đang áp dụng (đ/tấn)</h2>
          <table>
            <tbody>
              {Object.entries(PRICE_GROUP).map(([g, label]) => {
                const cur = p.currentPrices.find((c) => c.priceGroup === g);
                return (
                  <tr key={g}>
                    <td>{label}</td>
                    <td className="num">{money(cur?.pricePerTon)}</td>
                    <td className="muted small">{cur ? `từ ${date(cur.effectiveFrom)}` : 'chưa có giá'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {can(me) && (
            <>
              <h3 style={{ marginTop: 16 }}>Đổi giá (chỉ Chủ)</h3>
              <ActionForm action={changePrice.bind(null, p.id)}>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="effectiveFrom">Áp dụng từ ngày</label>
                    <input id="effectiveFrom" name="effectiveFrom" type="date" min={today} defaultValue={today} required />
                  </div>
                  {Object.entries(PRICE_GROUP).map(([g, label]) => (
                    <div className="field" key={g}>
                      <label htmlFor={`price_${g}`}>{label}</label>
                      <input id={`price_${g}`} name={`price_${g}`} type="number" min={0} step={1000} placeholder="giữ nguyên" />
                    </div>
                  ))}
                  <div className="field wide">
                    <label htmlFor="note">Ghi chú</label>
                    <input id="note" name="note" placeholder="vd: giá lúa đầu vụ tăng" />
                  </div>
                </div>
                <SubmitButton className="btn gold">Lưu giá mới</SubmitButton>
              </ActionForm>
            </>
          )}
        </div>
      </div>

      {can(me, 'SALES') && (
        <div className="card">
          <h2>Sửa thông tin</h2>
          <ActionForm action={updateProduct.bind(null, p.id)}>
            <ProductFields p={p} />
            <label className="check" style={{ marginBottom: 12 }}>
              <input type="checkbox" name="isActive" defaultChecked={p.isActive} /> Đang bán
            </label>
            <SubmitButton>Lưu thay đổi</SubmitButton>
          </ActionForm>
        </div>
      )}

      <div className="card">
        <h2>Lịch sử giá</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Từ ngày</th>
                <th>Nhóm khách</th>
                <th className="num">Giá / tấn</th>
                <th>Người đặt</th>
                <th>Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {p.priceHistory.map((h) => (
                <tr key={h.id}>
                  <td>
                    {date(h.effectiveFrom)}{' '}
                    {h.effectiveFrom.slice(0, 10) > today && <span className="badge gold">sắp áp dụng</span>}
                  </td>
                  <td>{PRICE_GROUP[h.priceGroup]}</td>
                  <td className="num">{money(h.pricePerTon)}</td>
                  <td>{h.createdBy?.fullName ?? '—'}</td>
                  <td className="muted">{h.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
