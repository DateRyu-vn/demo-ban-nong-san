import { ActionForm, SubmitButton } from '@/components/forms';
import { PageHead } from '@/components/ui';
import { createCustomer } from '../actions';
import { CustomerFields } from '../customer-fields';

export const metadata = { title: 'Thêm khách hàng' };

export default function NewCustomerPage() {
  return (
    <>
      <PageHead title="Thêm khách hàng" sub="Mã khách sinh tự động. Hạn mức công nợ mặc định 0 (chỉ Chủ được đổi)." />
      <div className="card">
        <ActionForm action={createCustomer}>
          <CustomerFields />
          <SubmitButton>Lưu khách</SubmitButton>
        </ActionForm>
      </div>
    </>
  );
}
