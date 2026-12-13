import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');
  const { data: p } = await sb.from('profiles').select('role,status').eq('id', user.id).maybeSingle();
  if (p?.role !== 'admin' || p.status !== 'active') redirect('/');

  return (
    <div className="admin-workspace">
      <aside className="admin-sidebar">
        <small>LOXADA · MANAGEMENT</small>
        <h2>Administration</h2>
        <nav>
          <Link href="/admin">Overview</Link>
          <Link href="/admin/products">Products</Link>
          <Link href="/admin/orders">Orders</Link>
          <Link href="/admin/series">Series &amp; chapters</Link>
          <Link href="/admin/authors">Creator applications</Link>
          <Link href="/admin/analytics">Analytics</Link>
        </nav>
        <Link href="/">Return to storefront ↗</Link>
      </aside>
      <div className="admin-main">{children}</div>
    </div>
  );
}
