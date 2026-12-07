'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { api } from '@/lib/api';
import { attempt, num, str, type ActionState } from '@/lib/actions';
import { todayIso } from '@/lib/format';
import { salesDocBody } from '@/lib/sales-form';

const refresh = (id: number) => revalidatePath(`/quan-tri/don-hang/${id}`);

export async function createOrder(_: ActionState, form: FormData): Promise<ActionState> {
  let id = 0;
  const res = await attempt(async () => {
    id = (await api<{ id: number }>('/orders', { method: 'POST', body: salesDocBody(form) })).id;
  });
  if (res?.error) return res;
  redirect(`/quan-tri/don-hang/${id}`);
}

/** Xác nhận đơn = kiểm tra hạn mức công nợ + giữ hàng theo FIFO. Chủ có thể tick "duyệt vượt hạn mức". */
export async function confirmOrder(id: number, _: ActionState, form: FormData): Promise<ActionState> {
  return attempt(async () => {
    await api(`/orders/${id}/confirm`, { method: 'POST', body: { overrideCredit: form.get('overrideCredit') === 'on' } });
    refresh(id);
    return { ok: 'Đã xác nhận và giữ hàng' };
  });
}

export async function cancelOrder(id: number, _: ActionState, form: FormData): Promise<ActionState> {
  return attempt(async () => {
    await api(`/orders/${id}/cancel`, { method: 'POST', body: { reason: str(form, 'reason') } });
    refresh(id);
    return { ok: 'Đã huỷ đơn, hàng đang giữ đã được trả lại kho' };
  });
}

/** Phiếu giao kiêm phiếu cân: cân xe có hàng, cân xe rỗng, chia khối lượng theo từng dòng đơn */
export async function createDelivery(id: number, itemIds: number[], _: ActionState, form: FormData): Promise<ActionState> {
  const lines = itemIds
    .map((orderItemId) => ({ orderItemId, qtyKg: num(form, `qty_${orderItemId}`) ?? 0 }))
    .filter((l) => l.qtyKg > 0);
  if (lines.length === 0) return { error: 'Nhập khối lượng giao cho ít nhất một dòng' };
  return attempt(async () => {
    await api(`/orders/${id}/deliveries`, {
      method: 'POST',
      body: {
        vehiclePlate: str(form, 'vehiclePlate'),
        driverName: str(form, 'driverName'),
        grossKg: num(form, 'grossKg'),
        tareKg: num(form, 'tareKg'),
        note: str(form, 'note'),
        lines,
      },
    });
    refresh(id);
    return { ok: 'Đã lưu phiếu giao' };
  });
}

export async function completeOrder(id: number): Promise<ActionState> {
  return attempt(async () => {
    await api(`/orders/${id}/complete`, { method: 'POST' });
    refresh(id);
    return { ok: 'Đã hoàn tất đơn, tiền tính lại theo khối lượng cân thực tế' };
  });
}

export async function addPayment(id: number, _: ActionState, form: FormData): Promise<ActionState> {
  return attempt(async () => {
    const paidDate = str(form, 'paidAt');
    await api(`/orders/${id}/payments`, {
      method: 'POST',
      body: {
        amount: num(form, 'amount'),
        method: str(form, 'method'),
        reference: str(form, 'reference'),
        // Thu hôm nay → để API lấy giờ hiện tại; ngày trước đó → 12:00 trưa giờ Việt Nam ngày đó
        paidAt: paidDate && paidDate !== todayIso() ? `${paidDate}T12:00:00+07:00` : undefined,
        note: str(form, 'note'),
      },
    });
    refresh(id);
    return { ok: 'Đã ghi phiếu thu' };
  });
}
