'use server';

import { redirect } from 'next/navigation';
import { api } from '@/lib/api';
import { attempt, num, str, type ActionState } from '@/lib/actions';
import { todayIso } from '@/lib/format';

/**
 * Lưu phiếu thu theo khách.
 * - "Tự động": không gửi danh sách gạch nợ, API tự gạch đơn hạn trả sớm nhất trước (tính lại lúc lưu, có khoá).
 * - "Theo số nhập": gửi số gạch từng đơn; API kiểm tra từng đơn và tổng phải bằng số tiền thu.
 */
export async function createPayment(customerId: number, orderIds: number[], _: ActionState, form: FormData): Promise<ActionState> {
  const manual = form.get('mode') === 'manual';
  const allocations = orderIds
    .map((orderId) => ({ orderId, amount: num(form, `alloc_${orderId}`) ?? 0 }))
    .filter((a) => a.amount > 0);
  if (manual && allocations.length === 0) return { error: 'Nhập số gạch nợ cho ít nhất một đơn' };

  let id = 0;
  const res = await attempt(async () => {
    const paidDate = str(form, 'paidAt');
    const saved = await api<{ id: number }>('/payments', {
      method: 'POST',
      body: {
        customerId,
        amount: num(form, 'amount'),
        method: str(form, 'method'),
        reference: str(form, 'reference'),
        // Thu hôm nay → để API lấy giờ hiện tại; ngày trước đó → 12:00 trưa giờ Việt Nam ngày đó
        paidAt: paidDate && paidDate !== todayIso() ? `${paidDate}T12:00:00+07:00` : undefined,
        note: str(form, 'note'),
        allocations: manual ? allocations : undefined,
      },
    });
    id = saved.id;
  });
  if (res?.error) return res;
  redirect(`/quan-tri/thu-tien/${id}`);
}
