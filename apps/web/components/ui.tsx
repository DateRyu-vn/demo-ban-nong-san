// Thành phần hiển thị đơn giản (Server Component, không cần JavaScript trên trình duyệt)
import Link from 'next/link';
import { ADJUSTMENT_STATUS, ORDER_STATUS, QUOTE_STATUS, REQUEST_STATUS } from '@/lib/format';

export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <div className="sub">{sub}</div>}
      </div>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

const STATUS_COLOR: Record<string, string> = {
  PENDING: 'gold',
  CONFIRMED: 'blue',
  DELIVERING: 'blue',
  COMPLETED: 'green',
  CANCELLED: 'red',
  DRAFT: '',
  SENT: 'blue',
  ACCEPTED: 'green',
  REJECTED: 'red',
  EXPIRED: '',
  NEW: 'gold',
  QUOTED: 'green',
  APPROVED: 'green',
};

export function StatusBadge({ status, kind }: { status: string; kind: 'order' | 'quote' | 'request' | 'adjustment' }) {
  const labels = { order: ORDER_STATUS, quote: QUOTE_STATUS, request: REQUEST_STATUS, adjustment: ADJUSTMENT_STATUS }[kind];
  return <span className={`badge ${STATUS_COLOR[status] ?? ''}`}>{labels[status] ?? status}</span>;
}

/** Phân trang bằng link (giữ nguyên các bộ lọc khác trên URL) */
export function Pagination({
  page,
  pageSize,
  total,
  basePath,
  params,
}: {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const sp = new URLSearchParams(Object.entries({ ...params, page: String(p) }).filter(([, v]) => v) as [string, string][]);
    return `${basePath}?${sp}`;
  };
  return (
    <div className="pagination small">
      <span className="muted">
        {total} dòng · trang {page}/{pages}
      </span>
      {page > 1 && (
        <Link className="btn ghost sm" href={href(page - 1)}>
          ← Trước
        </Link>
      )}
      {page < pages && (
        <Link className="btn ghost sm" href={href(page + 1)}>
          Sau →
        </Link>
      )}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="muted" style={{ padding: '12px 0' }}>{children}</p>;
}
