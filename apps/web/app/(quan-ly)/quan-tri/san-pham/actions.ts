'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { api } from '@/lib/api';
import { attempt, dec, num, str, type ActionState } from '@/lib/actions';
import type { Product } from '@/lib/types';

/** Đọc các ô của form sản phẩm thành body gửi API */
function productBody(form: FormData) {
  return {
    code: str(form, 'code'),
    name: str(form, 'name'),
    nameEn: str(form, 'nameEn'),
    category: str(form, 'category'),
    description: str(form, 'description'),
    saleUnit: str(form, 'saleUnit'),
    kgPerUnit: num(form, 'kgPerUnit'),
    fatPct: dec(form, 'fatPct'),
    starchPct: dec(form, 'starchPct'),
    moisturePct: dec(form, 'moisturePct'),
    listPricePerTon: num(form, 'listPricePerTon'),
    vatRate: num(form, 'vatRate'),
    minStockKg: num(form, 'minStockKg'),
  };
}

export async function createProduct(_: ActionState, form: FormData): Promise<ActionState> {
  let id = 0;
  const res = await attempt(async () => {
    id = (await api<Product>('/products', { method: 'POST', body: productBody(form) })).id;
  });
  if (res?.error) return res;
  redirect(`/quan-tri/san-pham/${id}`);
}

export async function updateProduct(id: number, _: ActionState, form: FormData): Promise<ActionState> {
  return attempt(async () => {
    const { code: _code, ...body } = productBody(form); // mã không cho sửa
    await api(`/products/${id}`, { method: 'PATCH', body: { ...body, isActive: form.get('isActive') === 'on' } });
    revalidatePath(`/quan-tri/san-pham/${id}`);
    return { ok: 'Đã lưu thông tin sản phẩm' };
  });
}

/** Đợt đổi giá cho một sản phẩm: mỗi nhóm khách một ô, ô trống = giữ giá cũ */
export async function changePrice(productId: number, _: ActionState, form: FormData): Promise<ActionState> {
  const items = ['DEALER_L1', 'DEALER_L2', 'FACTORY', 'RETAIL']
    .map((g) => ({ productId, priceGroup: g, pricePerTon: num(form, `price_${g}`) }))
    .filter((i) => i.pricePerTon !== undefined);
  if (items.length === 0) return { error: 'Nhập giá mới cho ít nhất một nhóm khách' };
  return attempt(async () => {
    await api('/prices', {
      method: 'POST',
      body: { effectiveFrom: str(form, 'effectiveFrom'), note: str(form, 'note'), items },
    });
    revalidatePath(`/quan-tri/san-pham/${productId}`);
    return { ok: `Đã lưu ${items.length} dòng giá mới` };
  });
}
