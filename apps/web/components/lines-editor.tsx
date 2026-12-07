'use client';

// Phần chọn khách + các dòng hàng cho form báo giá / đơn hàng (chạy trên trình duyệt để thêm/xoá dòng, tính tạm tiền).
// Kết quả gửi lên server qua ô ẩn "items" (JSON). Số tiền chính thức do API tính lại, ở đây chỉ để xem trước.
import { useState } from 'react';

export interface EditorProduct {
  id: number;
  code: string;
  name: string;
  kgPerUnit: number;
}
export interface EditorCustomer {
  id: number;
  code: string;
  name: string;
  priceGroup: string;
}
/** prices[productId][priceGroup] = giá/tấn đang áp dụng */
export type PriceMap = Record<number, Record<string, string>>;

interface Line {
  productId: number;
  quantityKg: string;
  pricePerTon: string; // trống = theo bảng giá
}

const vnd = new Intl.NumberFormat('vi-VN');

export function LinesEditor({
  products,
  customers,
  prices,
  defaultCustomerId,
  defaultLine,
}: {
  products: EditorProduct[];
  customers: EditorCustomer[];
  prices: PriceMap;
  defaultCustomerId?: number;
  defaultLine?: { productId: number; quantityKg: number }; // điền sẵn từ yêu cầu báo giá
}) {
  const [customerId, setCustomerId] = useState<number>(defaultCustomerId ?? customers[0]?.id);
  const [lines, setLines] = useState<Line[]>([
    defaultLine
      ? { productId: defaultLine.productId, quantityKg: String(defaultLine.quantityKg), pricePerTon: '' }
      : { productId: products[0]?.id, quantityKg: '', pricePerTon: '' },
  ]);

  const group = customers.find((c) => c.id === customerId)?.priceGroup ?? 'RETAIL';
  const listPrice = (productId: number) => prices[productId]?.[group];
  const update = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  // Tiền dòng = kg × giá/tấn ÷ 1000 (API làm tròn chính xác bằng Decimal)
  const amount = (l: Line) => {
    const price = Number(l.pricePerTon || listPrice(l.productId) || 0);
    return Math.round((Number(l.quantityKg || 0) * price) / 1000);
  };
  const total = lines.reduce((s, l) => s + amount(l), 0);

  const payload = lines
    .filter((l) => l.quantityKg)
    .map((l) => ({
      productId: l.productId,
      quantityKg: Number(l.quantityKg),
      ...(l.pricePerTon && { pricePerTon: Number(l.pricePerTon) }),
    }));

  return (
    <>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="customerId">Khách hàng</label>
          <select id="customerId" name="customerId" value={customerId} onChange={(e) => setCustomerId(Number(e.target.value))}>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="table-wrap" style={{ marginBottom: 14 }}>
        <table className="lines-editor">
          <thead>
            <tr>
              <th>Sản phẩm</th>
              <th className="num">Khối lượng (kg)</th>
              <th className="num">Giá / tấn</th>
              <th className="num">Thành tiền (tạm tính)</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => {
              const p = products.find((x) => x.id === l.productId);
              const lp = listPrice(l.productId);
              return (
                <tr key={i}>
                  <td>
                    <select value={l.productId} onChange={(e) => update(i, { productId: Number(e.target.value) })}>
                      {products.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.code} · {x.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="num">
                    <input
                      type="number"
                      min={p?.kgPerUnit ?? 1}
                      step={p?.kgPerUnit ?? 1}
                      value={l.quantityKg}
                      onChange={(e) => update(i, { quantityKg: e.target.value })}
                      required
                    />
                    <div className="muted small">bội số {vnd.format(p?.kgPerUnit ?? 1)} kg</div>
                  </td>
                  <td className="num">
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={l.pricePerTon}
                      placeholder={lp ? vnd.format(Number(lp)) : 'chưa có giá'}
                      onChange={(e) => update(i, { pricePerTon: e.target.value })}
                    />
                    <div className="muted small">trống = theo bảng giá</div>
                  </td>
                  <td className="num">{vnd.format(amount(l))} đ</td>
                  <td>
                    {lines.length > 1 && (
                      <button type="button" className="btn ghost sm" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
                        Xoá
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => setLines((ls) => [...ls, { productId: products[0]?.id, quantityKg: '', pricePerTon: '' }])}
                >
                  + Thêm dòng
                </button>
              </td>
              <td className="num" style={{ fontWeight: 700 }}>
                {vnd.format(total)} đ
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <input type="hidden" name="items" value={JSON.stringify(payload)} />
    </>
  );
}
