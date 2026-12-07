import { PRICE_GROUP } from '@/lib/format';
import type { Customer } from '@/lib/types';

/** Ô nhập thông tin khách, dùng chung cho thêm và sửa. Hạn mức công nợ nằm ở form riêng của Chủ. */
export function CustomerFields({ c }: { c?: Customer }) {
  const text = (name: keyof Customer, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} defaultValue={(c?.[name] as string | null) ?? ''} {...props} />
    </div>
  );
  return (
    <div className="form-grid">
      {text('name', 'Tên khách', { required: true })}
      {text('contactName', 'Người liên hệ')}
      {text('phone', 'Số điện thoại', { required: true, inputMode: 'tel' })}
      {text('email', 'Email', { type: 'email' })}
      {text('taxCode', 'Mã số thuế')}
      {text('province', 'Tỉnh/thành')}
      <div className="field">
        <label htmlFor="priceGroup">Nhóm giá</label>
        <select id="priceGroup" name="priceGroup" defaultValue={c?.priceGroup ?? 'RETAIL'}>
          {Object.entries(PRICE_GROUP).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <div className="field wide">
        <label htmlFor="address">Địa chỉ giao hàng</label>
        <input id="address" name="address" defaultValue={c?.address ?? ''} />
      </div>
      <div className="field wide">
        <label htmlFor="note">Ghi chú</label>
        <textarea id="note" name="note" rows={2} defaultValue={c?.note ?? ''} />
      </div>
    </div>
  );
}
