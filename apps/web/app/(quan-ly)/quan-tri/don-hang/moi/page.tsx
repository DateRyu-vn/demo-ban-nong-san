import { ActionForm, SubmitButton } from '@/components/forms';
import { LinesEditor } from '@/components/lines-editor';
import { PageHead } from '@/components/ui';
import { loadSalesFormData } from '@/lib/sales-form';
import { createOrder } from '../actions';

export const metadata = { title: 'Tạo đơn hàng' };

export default async function NewOrderPage({ searchParams }: { searchParams: Promise<{ customerId?: string }> }) {
  const { customerId } = await searchParams;
  const data = await loadSalesFormData();

  return (
    <>
      <PageHead title="Tạo đơn hàng" sub="Đơn mới ở trạng thái chờ xác nhận; chưa giữ hàng, chưa kiểm tra công nợ" />
      <div className="card">
        <ActionForm action={createOrder}>
          <LinesEditor {...data} defaultCustomerId={customerId ? Number(customerId) : undefined} />
          <div className="form-grid">
            <div className="field">
              <label htmlFor="shippingFee">Phí vận chuyển (đ)</label>
              <input id="shippingFee" name="shippingFee" type="number" min={0} step={1000} defaultValue={0} />
            </div>
            <div className="field wide">
              <label htmlFor="deliveryAddress">Địa chỉ giao (trống = địa chỉ của khách)</label>
              <input id="deliveryAddress" name="deliveryAddress" />
            </div>
            <div className="field wide">
              <label htmlFor="note">Ghi chú</label>
              <textarea id="note" name="note" rows={2} />
            </div>
          </div>
          <SubmitButton>Lưu đơn</SubmitButton>
        </ActionForm>
      </div>
    </>
  );
}
