import { ActionForm, SubmitButton } from '@/components/forms';
import { PageHead } from '@/components/ui';
import { api, type Page } from '@/lib/api';
import { todayIso } from '@/lib/format';
import type { Product } from '@/lib/types';
import { receiveLot } from '../actions';

export const metadata = { title: 'Nhập lô' };

export default async function ReceiveLotPage() {
  const products = await api<Page<Product>>('/products?active=true&pageSize=100');
  return (
    <>
      <PageHead title="Phiếu nhập lô" sub="Mã lô sinh tự động. Chỉ tiêu ghi theo kết quả đo thực tế của lô." />
      <div className="card">
        <ActionForm action={receiveLot}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="productId">Sản phẩm</label>
              <select id="productId" name="productId" required>
                {products.items.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="receivedTons">Khối lượng nhập (tấn)</label>
              <input id="receivedTons" name="receivedTons" type="number" step="0.001" min="0.001" required />
            </div>
            <div className="field">
              <label htmlFor="productionDate">Ngày sản xuất</label>
              <input id="productionDate" name="productionDate" type="date" max={todayIso()} defaultValue={todayIso()} required />
            </div>
            <div className="field">
              <label htmlFor="expiryDate">Hạn dùng</label>
              <input id="expiryDate" name="expiryDate" type="date" />
            </div>
            <div className="field">
              <label htmlFor="fatPct">Độ béo đo được (%)</label>
              <input id="fatPct" name="fatPct" type="number" step="0.01" />
            </div>
            <div className="field">
              <label htmlFor="starchPct">Tinh bột (%)</label>
              <input id="starchPct" name="starchPct" type="number" step="0.01" />
            </div>
            <div className="field">
              <label htmlFor="moisturePct">Độ ẩm (%)</label>
              <input id="moisturePct" name="moisturePct" type="number" step="0.01" />
            </div>
            <div className="field wide">
              <label htmlFor="note">Ghi chú</label>
              <input id="note" name="note" placeholder="vd: nhập từ nhà máy xay ..." />
            </div>
          </div>
          <SubmitButton>Lưu phiếu nhập</SubmitButton>
        </ActionForm>
      </div>
    </>
  );
}
