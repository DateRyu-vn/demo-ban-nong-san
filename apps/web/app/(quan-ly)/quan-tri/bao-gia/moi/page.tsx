import { ActionForm, SubmitButton } from '@/components/forms';
import { LinesEditor } from '@/components/lines-editor';
import { PageHead } from '@/components/ui';
import { api, type Page } from '@/lib/api';
import { kg, todayIso } from '@/lib/format';
import { loadSalesFormData } from '@/lib/sales-form';
import { createQuote } from '../actions';

export const metadata = { title: 'Lập báo giá' };

interface RequestRow {
  id: number;
  contactName: string;
  companyName: string | null;
  phone: string;
  quantityKg: number;
  deliveryAddress: string | null;
  message: string | null;
  productId: number | null;
  product: { name: string } | null;
}

export default async function NewQuotePage({ searchParams }: { searchParams: Promise<{ requestId?: string }> }) {
  const { requestId } = await searchParams;
  const [data, requests] = await Promise.all([
    loadSalesFormData(),
    requestId ? api<Page<RequestRow>>('/quote-requests?status=NEW&pageSize=100') : null,
  ]);
  const request = requests?.items.find((r) => r.id === Number(requestId));
  // Khách cũ gửi yêu cầu từ web: tìm theo số điện thoại để chọn sẵn
  const known = request
    ? (await api<Page<{ id: number; name: string }>>(`/customers?search=${encodeURIComponent(request.phone)}&pageSize=1`)).items[0]
    : undefined;

  return (
    <>
      <PageHead title="Lập báo giá" sub="Giá để trống sẽ lấy theo bảng giá của nhóm khách hôm nay" />
      {request && (
        <p className="alert alert-info">
          Từ yêu cầu của <b>{request.contactName}</b>
          {request.companyName && ` (${request.companyName})`}, {request.phone}: {request.product?.name ?? 'chưa chọn sản phẩm'},{' '}
          {kg(request.quantityKg)}. {request.message}
          <br />
          {known
            ? `Số điện thoại trùng với khách ${known.name}, đã chọn sẵn bên dưới.`
            : 'Số điện thoại chưa có trong danh sách khách: hãy thêm khách ở trang Khách hàng trước rồi quay lại.'}
        </p>
      )}
      <div className="card">
        <ActionForm action={createQuote}>
          {request && <input type="hidden" name="quoteRequestId" value={request.id} />}
          <LinesEditor
            {...data}
            defaultCustomerId={known?.id}
            defaultLine={request?.productId ? { productId: request.productId, quantityKg: request.quantityKg } : undefined}
          />
          <div className="form-grid">
            <div className="field">
              <label htmlFor="validUntil">Hiệu lực đến</label>
              <input id="validUntil" name="validUntil" type="date" min={todayIso()} defaultValue={todayIso(7)} required />
            </div>
            <div className="field">
              <label htmlFor="shippingFee">Phí vận chuyển (đ)</label>
              <input id="shippingFee" name="shippingFee" type="number" min={0} step={1000} defaultValue={0} />
            </div>
            <div className="field wide">
              <label htmlFor="deliveryAddress">Địa chỉ giao (trống = địa chỉ của khách)</label>
              <input id="deliveryAddress" name="deliveryAddress" defaultValue={request?.deliveryAddress ?? ''} />
            </div>
            <div className="field wide">
              <label htmlFor="note">Ghi chú</label>
              <textarea id="note" name="note" rows={2} />
            </div>
          </div>
          <SubmitButton>Lưu báo giá (nháp)</SubmitButton>
        </ActionForm>
      </div>
    </>
  );
}
