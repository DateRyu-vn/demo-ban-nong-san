// Dữ liệu cho form có nhiều dòng hàng (báo giá, đơn hàng): khách, sản phẩm đang bán, bảng giá hiện hành.
import { num, str } from './actions';
import { api, type Page } from './api';
import type { EditorCustomer, EditorProduct, PriceMap } from '@/components/lines-editor';
import type { CurrentPrice } from './types';

export async function loadSalesFormData() {
  const [customers, products, current] = await Promise.all([
    api<Page<EditorCustomer>>('/customers?active=true&pageSize=100'),
    api<Page<EditorProduct>>('/products?active=true&pageSize=100'),
    api<CurrentPrice[]>('/prices/current'),
  ]);
  const prices: PriceMap = {};
  for (const p of current) (prices[p.productId] ??= {})[p.priceGroup] = p.pricePerTon;
  return {
    // chỉ gửi các trường cần thiết xuống trình duyệt
    customers: customers.items.map(({ id, code, name, priceGroup }) => ({ id, code, name, priceGroup })),
    products: products.items.map(({ id, code, name, kgPerUnit }) => ({ id, code, name, kgPerUnit })),
    prices,
  };
}

/** Đọc các ô chung của form báo giá / đơn hàng */
export function salesDocBody(form: FormData) {
  return {
    customerId: num(form, 'customerId'),
    deliveryAddress: str(form, 'deliveryAddress'),
    shippingFee: num(form, 'shippingFee'),
    note: str(form, 'note'),
    items: JSON.parse(String(form.get('items') ?? '[]')),
  };
}
