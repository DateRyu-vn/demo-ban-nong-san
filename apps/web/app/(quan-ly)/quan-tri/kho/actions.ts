'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { api } from '@/lib/api';
import { attempt, dec, num, str, tonsToKg, type ActionState } from '@/lib/actions';

/** Phiếu nhập lô. Khối lượng nhập theo tấn cho dễ gõ, gửi API theo kg. */
export async function receiveLot(_: ActionState, form: FormData): Promise<ActionState> {
  let id = 0;
  const res = await attempt(async () => {
    const lot = await api<{ id: number }>('/lots', {
      method: 'POST',
      body: {
        productId: num(form, 'productId'),
        productionDate: str(form, 'productionDate'),
        expiryDate: str(form, 'expiryDate'),
        receivedKg: tonsToKg(form, 'receivedTons'),
        fatPct: dec(form, 'fatPct'),
        starchPct: dec(form, 'starchPct'),
        moisturePct: dec(form, 'moisturePct'),
        note: str(form, 'note'),
      },
    });
    id = lot.id;
  });
  if (res?.error) return res;
  redirect(`/quan-tri/kho/lo/${id}`);
}

/** Lập phiếu kiểm kê. Tuỳ cài đặt, phiếu được áp dụng ngay hoặc chờ Chủ duyệt. */
export async function adjustLot(lotId: number, _: ActionState, form: FormData): Promise<ActionState> {
  return attempt(async () => {
    const adj = await api<{ status: string; deltaKg: number }>(`/lots/${lotId}/adjust`, {
      method: 'POST',
      body: { countedKg: num(form, 'countedKg'), reason: str(form, 'reason') },
    });
    revalidatePath(`/quan-tri/kho/lo/${lotId}`);
    return {
      ok:
        adj.status === 'APPROVED'
          ? `Đã điều chỉnh tồn (${adj.deltaKg > 0 ? '+' : ''}${adj.deltaKg} kg)`
          : 'Đã gửi phiếu, đang chờ Chủ duyệt',
    };
  });
}

export async function approveAdjustment(id: number, _: ActionState, form: FormData): Promise<ActionState> {
  return attempt(async () => {
    await api(`/stock-adjustments/${id}/approve`, { method: 'POST', body: { note: str(form, 'note') } });
    revalidatePath('/quan-tri/kho/kiem-ke');
    return { ok: 'Đã duyệt' };
  });
}

export async function rejectAdjustment(id: number, _: ActionState, form: FormData): Promise<ActionState> {
  return attempt(async () => {
    await api(`/stock-adjustments/${id}/reject`, { method: 'POST', body: { note: str(form, 'note') } });
    revalidatePath('/quan-tri/kho/kiem-ke');
    return { ok: 'Đã từ chối' };
  });
}

/** Bật/tắt một cài đặt (chỉ Chủ) */
export async function toggleSetting(key: string, value: boolean, _: ActionState): Promise<ActionState> {
  return attempt(async () => {
    await api('/settings', { method: 'PATCH', body: { [key]: value } });
    revalidatePath('/quan-tri/cai-dat');
    return { ok: value ? 'Đã bật' : 'Đã tắt' };
  });
}
