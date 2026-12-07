'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { api } from '@/lib/api';
import { attempt, num, str, type ActionState } from '@/lib/actions';
import { salesDocBody } from '@/lib/sales-form';

export async function createQuote(_: ActionState, form: FormData): Promise<ActionState> {
  let id = 0;
  const res = await attempt(async () => {
    const quote = await api<{ id: number }>('/quotes', {
      method: 'POST',
      body: { ...salesDocBody(form), validUntil: str(form, 'validUntil'), quoteRequestId: num(form, 'quoteRequestId') },
    });
    id = quote.id;
  });
  if (res?.error) return res;
  redirect(`/quan-tri/bao-gia/${id}`);
}

export async function sendQuote(id: number): Promise<ActionState> {
  return attempt(async () => {
    await api(`/quotes/${id}/send`, { method: 'POST' });
    revalidatePath(`/quan-tri/bao-gia/${id}`);
    return { ok: 'Đã đánh dấu gửi khách' };
  });
}

export async function rejectQuote(id: number): Promise<ActionState> {
  return attempt(async () => {
    await api(`/quotes/${id}/reject`, { method: 'POST' });
    revalidatePath(`/quan-tri/bao-gia/${id}`);
    return { ok: 'Đã ghi nhận khách từ chối' };
  });
}

/** Khách đồng ý → API tạo đơn PENDING cùng giá → chuyển sang trang đơn */
export async function acceptQuote(id: number): Promise<ActionState> {
  let orderId = 0;
  const res = await attempt(async () => {
    orderId = (await api<{ id: number }>(`/quotes/${id}/accept`, { method: 'POST' })).id;
  });
  if (res?.error) return res;
  redirect(`/quan-tri/don-hang/${orderId}`);
}

export async function rejectRequest(id: number): Promise<ActionState> {
  return attempt(async () => {
    await api(`/quote-requests/${id}`, { method: 'PATCH', body: { status: 'REJECTED' } });
    revalidatePath('/quan-tri/bao-gia');
    return { ok: 'Đã đánh dấu không xử lý' };
  });
}
