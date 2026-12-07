import { Nav } from '@/components/nav';
import { can, getMe, ROLE_LABEL } from '@/lib/session';
import { logout } from '../dang-nhap/actions';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe();

  // Menu theo vai trò (chỉ để gọn giao diện; quyền thật do API kiểm tra)
  const groups = [
    { title: 'Chung', items: [{ href: '/quan-tri', label: 'Tổng quan' }] },
    {
      title: 'Bán hàng',
      items: [
        { href: '/quan-tri/bao-gia', label: 'Báo giá' },
        { href: '/quan-tri/don-hang', label: 'Đơn hàng' },
        { href: '/quan-tri/khach-hang', label: 'Khách hàng' },
        ...(can(me, 'ACCOUNTANT') ? [{ href: '/quan-tri/thu-tien', label: 'Thu tiền' }] : []),
      ],
    },
    {
      title: 'Hàng hoá',
      items: [
        { href: '/quan-tri/san-pham', label: 'Sản phẩm, bảng giá' },
        { href: '/quan-tri/kho', label: 'Tồn kho' },
        { href: '/quan-tri/kho/lo', label: 'Lô hàng' },
        { href: '/quan-tri/kho/kiem-ke', label: 'Kiểm kê' },
        { href: '/quan-tri/kho/lich-su', label: 'Lịch sử kho' },
      ],
    },
    ...(can(me, 'ACCOUNTANT') ? [{ title: 'Báo cáo', items: [{ href: '/quan-tri/bao-cao', label: 'Doanh thu, công nợ' }] }] : []),
    ...(can(me) ? [{ title: 'Hệ thống', items: [{ href: '/quan-tri/cai-dat', label: 'Cài đặt' }] }] : []),
  ];

  return (
    <div className="admin">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-name">Nông sản Phù Sa</div>
          <div className="brand-sub">Quản lý bán sỉ · dữ liệu giả</div>
        </div>
        <Nav groups={groups} />
      </aside>
      <div className="main">
        <header className="topbar">
          <span>
            {me.fullName} <span className="badge gold">{ROLE_LABEL[me.role]}</span>
          </span>
          <form action={logout}>
            <button className="btn ghost sm" type="submit">
              Đăng xuất
            </button>
          </form>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
