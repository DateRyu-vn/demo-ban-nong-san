import Link from 'next/link';
import { ActionForm, SubmitButton } from '@/components/forms';
import { Empty, PageHead, Pagination, StatusBadge } from '@/components/ui';
import { api, qs, type Page } from '@/lib/api';
import { ADJUSTMENT_STATUS, dateTime, kg } from '@/lib/format';
import { can, getMe } from '@/lib/session';
import { approveAdjustment, rejectAdjustment } from '../actions';

export const metadata = { title: 'Kiểm kê' };

interface Row {
  id: number;
  lotId: number;
  systemKg: number;
  countedKg: number;
  deltaKg: number;
  reason: string;
  status: string;
  requestedAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
  lot: { code: string; onHandKg: number; product: { name: string } };
  requestedBy: { fullName: string };
  reviewedBy: { fullName: string } | null;
}

type SP = { status?: string; page?: string };

export default async function AdjustmentsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const status = sp.status ?? 'PENDING';
  const [me, data, settings] = await Promise.all([
    getMe(),
    api<Page<Row>>(`/stock-adjustments${qs({ status: status === 'ALL' ? undefined : status, page: sp.page })}`),
    api<{ key: string; value: boolean }[]>('/settings'),
  ]);
  const needApproval = settings.find((s) => s.key === 'adjustmentRequiresApproval')?.value;

  return (
    <>
      <PageHead title="Phiếu kiểm kê" sub="Lập phiếu ở trang chi tiết từng lô" />
      <p className="alert alert-info">
        {needApproval
          ? 'Đang BẬT duyệt: phiếu của Kho chờ Chủ duyệt mới cộng/trừ vào tồn.'
          : 'Đang TẮT duyệt: phiếu được áp dụng ngay khi lập.'}
      </p>

      <div className="filters">
        {['PENDING', 'APPROVED', 'REJECTED', 'ALL'].map((s) => (
          <Link key={s} className={`btn sm ${s === status ? '' : 'ghost'}`} href={`/quan-tri/kho/kiem-ke?status=${s}`}>
            {ADJUSTMENT_STATUS[s] ?? 'Tất cả'}
          </Link>
        ))}
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Lập lúc</th>
              <th>Lô</th>
              <th className="num">Hệ thống</th>
              <th className="num">Đếm được</th>
              <th className="num">Chênh lệch</th>
              <th>Lý do / người lập</th>
              <th>Trạng thái</th>
              <th>{status === 'PENDING' && can(me) ? 'Duyệt' : 'Người duyệt'}</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((a) => (
              <tr key={a.id}>
                <td className="nowrap">{dateTime(a.requestedAt)}</td>
                <td>
                  <Link href={`/quan-tri/kho/lo/${a.lotId}`}>{a.lot.code}</Link>
                  <div className="muted small">{a.lot.product.name}</div>
                </td>
                <td className="num">{kg(a.systemKg)}</td>
                <td className="num">{kg(a.countedKg)}</td>
                <td className="num" style={{ color: a.deltaKg < 0 ? 'var(--danger)' : 'var(--green-600)', fontWeight: 600 }}>
                  {a.deltaKg > 0 ? '+' : ''}
                  {kg(a.deltaKg)}
                </td>
                <td>
                  {a.reason}
                  <div className="muted small">{a.requestedBy.fullName}</div>
                </td>
                <td>
                  <StatusBadge status={a.status} kind="adjustment" />
                </td>
                <td style={{ minWidth: 230 }}>
                  {a.status === 'PENDING' && can(me) ? (
                    <>
                      <ActionForm action={approveAdjustment.bind(null, a.id)}>
                        <div className="actions">
                          <input name="note" placeholder="ghi chú (tuỳ chọn)" style={{ width: 140 }} />
                          <SubmitButton className="btn sm">Duyệt</SubmitButton>
                        </div>
                      </ActionForm>
                      <ActionForm action={rejectAdjustment.bind(null, a.id)}>
                        <div className="actions" style={{ marginTop: 6 }}>
                          <input name="note" placeholder="lý do từ chối" required minLength={3} style={{ width: 140 }} />
                          <SubmitButton className="btn sm danger">Từ chối</SubmitButton>
                        </div>
                      </ActionForm>
                    </>
                  ) : (
                    <span className="small">
                      {a.reviewedBy?.fullName ?? '—'}
                      {a.reviewNote && <div className="muted">{a.reviewNote}</div>}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.items.length === 0 && <Empty>Không có phiếu.</Empty>}
      </div>
      <Pagination page={data.page} pageSize={data.pageSize} total={data.total} basePath="/quan-tri/kho/kiem-ke" params={{ status }} />
    </>
  );
}
