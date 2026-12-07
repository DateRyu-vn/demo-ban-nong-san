'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { api } from '@/lib/api';
import { attempt, num, str, type ActionState } from '@/lib/actions';
import type { Customer } from '@/lib/types';

function customerBody(form: FormData) {
  return {
    name: str(form, 'name'),
    contactName: str(form, 'contactName'),
    phone: str(form, 'phone'),
    email: str(form, 'email'),
    taxCode: str(form, 'taxCode'),
    address: str(form, 'address'),
    province: str(form, 'province'),
    priceGroup: str(form, 'priceGroup'),
    note: str(form, 'note'),
  };
}

export async function createCustomer(_: ActionState, form: FormData): Promise<ActionState> {
  let id = 0;
  const res = await attempt(async () => {
    id = (await api<Customer>('/customers', { method: 'POST', body: customerBody(form) })).id;
  });
  if (res?.error) return res;
  redirect(`/quan-tri/khach-hang/${id}`);
}

export async function updateCustomer(id: number, _: ActionState, form: FormData): Promise<ActionState> {
  return attempt(async () => {
    await api(`/customers/${id}`, {
      method: 'PATCH',
      body: { ...customerBody(form), isActive: form.get('isActive') === 'on' },
    });
    revalidatePath(`/quan-tri/khach-hang/${id}`);
    return { ok: 'Đã lưu thông tin khách' };
  });
}

/** Hạn mức công nợ: chỉ Chủ (API kiểm tra lại quyền) */
export async function updateCredit(id: number, _: ActionState, form: FormData): Promise<ActionState> {
  return attempt(async () => {
    await api(`/customers/${id}/credit`, {
      method: 'PATCH',
      body: {
        creditLimit: num(form, 'creditLimit'),
        paymentTermDays: num(form, 'paymentTermDays'),
        reason: str(form, 'reason'),
      },
    });
    revalidatePath(`/quan-tri/khach-hang/${id}`);
    return { ok: 'Đã đổi hạn mức' };
  });
}
