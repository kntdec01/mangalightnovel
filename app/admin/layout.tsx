import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import AdminNav from '@/components/admin/AdminNav';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) redirect('/login');
  const { data: p } = await sb.from('profiles').select('role,status').eq('id', user.id).maybeSingle();
  if (p?.role !== 'admin' || p.status !== 'active') redirect('/');

  return (
    <div className="console-shell">
      <aside className="console-sidebar">
        <p className="eyebrow">LOXADA · MANAGEMENT</p>
        <h2>Administration</h2>
        <AdminNav />
      </aside>
      <div className="console-main">{children}</div>
    </div>
  );
}
