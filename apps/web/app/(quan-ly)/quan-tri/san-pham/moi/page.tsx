import { ActionForm, SubmitButton } from '@/components/forms';
import { PageHead } from '@/components/ui';
import { createProduct } from '../actions';
import { ProductFields } from '../product-fields';

export const metadata = { title: 'Thêm sản phẩm' };

export default function NewProductPage() {
  return (
    <>
      <PageHead title="Thêm sản phẩm" sub="Giá theo từng nhóm khách do Chủ đặt sau, ở trang chi tiết sản phẩm" />
      <div className="card">
        <ActionForm action={createProduct}>
          <ProductFields />
          <SubmitButton>Lưu sản phẩm</SubmitButton>
        </ActionForm>
      </div>
    </>
  );
}
