import { CATEGORY, SALE_UNIT } from '@/lib/format';
import type { Product } from '@/lib/types';

/** Các ô nhập của sản phẩm, dùng chung cho form thêm và form sửa */
export function ProductFields({ p }: { p?: Product }) {
  return (
    <div className="form-grid">
      <div className="field">
        <label htmlFor="code">Mã sản phẩm</label>
        <input id="code" name="code" defaultValue={p?.code} required disabled={!!p} placeholder="CAM-LAU-02" />
      </div>
      <div className="field">
        <label htmlFor="name">Tên</label>
        <input id="name" name="name" defaultValue={p?.name} required />
      </div>
      <div className="field">
        <label htmlFor="nameEn">Tên tiếng Anh</label>
        <input id="nameEn" name="nameEn" defaultValue={p?.nameEn ?? ''} />
      </div>
      <div className="field">
        <label htmlFor="category">Loại</label>
        <select id="category" name="category" defaultValue={p?.category ?? 'RICE_BRAN'}>
          {Object.entries(CATEGORY).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="saleUnit">Đơn vị bán</label>
        <select id="saleUnit" name="saleUnit" defaultValue={p?.saleUnit ?? 'TON'}>
          {Object.entries(SALE_UNIT).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="kgPerUnit">Số kg / đơn vị</label>
        <input id="kgPerUnit" name="kgPerUnit" type="number" min={1} defaultValue={p?.kgPerUnit ?? 1000} required />
      </div>
      <div className="field">
        <label htmlFor="listPricePerTon">Giá niêm yết (đ/tấn, chưa VAT)</label>
        <input id="listPricePerTon" name="listPricePerTon" type="number" min={0} defaultValue={p?.listPricePerTon} required />
      </div>
      <div className="field">
        <label htmlFor="vatRate">Thuế suất GTGT</label>
        {/* Đổi thuế suất chỉ áp dụng cho báo giá, đơn tạo SAU; đơn cũ giữ thuế suất đã chép vào dòng */}
        <select id="vatRate" name="vatRate" defaultValue={p?.vatRate ?? 5}>
          {[0, 5, 8, 10].map((r) => (
            <option key={r} value={r}>
              {r}%
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="minStockKg">Tồn tối thiểu (kg)</label>
        <input id="minStockKg" name="minStockKg" type="number" min={0} defaultValue={p?.minStockKg ?? 0} />
      </div>
      <div className="field">
        <label htmlFor="fatPct">Độ béo (%)</label>
        <input id="fatPct" name="fatPct" type="number" step="0.01" defaultValue={p?.fatPct ?? ''} />
      </div>
      <div className="field">
        <label htmlFor="starchPct">Tinh bột (%)</label>
        <input id="starchPct" name="starchPct" type="number" step="0.01" defaultValue={p?.starchPct ?? ''} />
      </div>
      <div className="field">
        <label htmlFor="moisturePct">Độ ẩm tối đa (%)</label>
        <input id="moisturePct" name="moisturePct" type="number" step="0.01" defaultValue={p?.moisturePct ?? ''} />
      </div>
      <div className="field wide">
        <label htmlFor="description">Mô tả</label>
        <textarea id="description" name="description" rows={3} defaultValue={p?.description ?? ''} />
      </div>
    </div>
  );
}
