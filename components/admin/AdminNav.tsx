'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  BookCheck,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Users,
} from 'lucide-react';

const ITEMS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/products', label: 'Products', icon: Package },
  { href: '/admin/pos', label: 'Point of sale', icon: ShoppingBag },
  { href: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { href: '/admin/manga-import', label: 'Manga import', icon: BookCheck },
  { href: '/admin/series', label: 'Series & chapters', icon: BookCheck },
  { href: '/admin/authors', label: 'Creator applications', icon: Users },
  { href: '/admin/sales-channels', label: 'Sales channels', icon: BarChart3 },
  { href: '/admin/analytics', label: 'BI & Analytics', icon: BarChart3 },
];

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Administration sections">
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={active ? 'is-active' : ''}
            aria-current={active ? 'page' : undefined}
          >
            <Icon className="ico-sm" /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
