'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export interface NavItem {
  href: string;
  label: string;
}

/** Menu thanh bên, tô sáng mục đang mở */
export function Nav({ groups }: { groups: { title: string; items: NavItem[] }[] }) {
  const pathname = usePathname();
  // Mục đang chọn = mục có đường dẫn dài nhất khớp với URL (/quan-tri/kho/lo không làm sáng /quan-tri/kho)
  const all = groups.flatMap((g) => g.items.map((i) => i.href));
  const best = all
    .filter((h) => pathname === h || pathname.startsWith(`${h}/`))
    .sort((a, b) => b.length - a.length)[0];
  const isActive = (href: string) => href === best;
  return (
    <nav className="nav">
      {groups.map((g) => (
        <div key={g.title}>
          <div className="nav-group">{g.title}</div>
          {g.items.map((i) => (
            <Link key={i.href} href={i.href} className={isActive(i.href) ? 'active' : undefined}>
              {i.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
