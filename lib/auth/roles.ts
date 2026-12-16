import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export type AppRole = 'admin' | 'author' | 'customer';

export function getRoleHomePath(role: AppRole | null | undefined): string {
  if (role === 'admin') return '/admin';
  if (role === 'author') return '/creator';
  return '/';
}

export async function getAuthContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, user: null, profile: null, role: null as AppRole | null, suspended: false };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name,role,status')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile || profile.status !== 'active') {
    return { supabase, user, profile, role: null as AppRole | null, suspended: true };
  }

  const role: AppRole =
    profile.role === 'admin' || profile.role === 'author' || profile.role === 'customer'
      ? profile.role
      : 'customer';

  return { supabase, user, profile, role, suspended: false };
}

export async function enforceReaderRole(options?: { requireAuth?: boolean; loginMessage?: string }) {
  const ctx = await getAuthContext();
  if (!ctx.user) {
    if (options?.requireAuth) {
      const msg = options.loginMessage
        ? `?message=${encodeURIComponent(options.loginMessage)}`
        : '';
      redirect(`/login${msg}`);
    }
    return ctx;
  }

  if (ctx.suspended) {
    redirect('/login?error=' + encodeURIComponent('Your account is suspended or inactive.'));
  }

  if (ctx.role !== 'customer') {
    redirect(getRoleHomePath(ctx.role));
  }

  return ctx;
}

// Public browsing only; never use this guard for customer mutations.
export async function enforcePublicBrowse() {
  const ctx = await getAuthContext();
  if (ctx.suspended) redirect('/login?error=' + encodeURIComponent('Your account is suspended or inactive.'));
  return ctx;
}
