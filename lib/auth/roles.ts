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
    return { supabase, user: null, profile: null, role: null as AppRole | null };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name,role,status')
    .eq('id', user.id)
    .maybeSingle();

  const role: AppRole =
    profile?.status === 'active' &&
    (profile.role === 'admin' || profile.role === 'author' || profile.role === 'customer')
      ? profile.role
      : 'customer';

  return { supabase, user, profile, role };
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

  if (ctx.role !== 'customer') {
    redirect(getRoleHomePath(ctx.role));
  }

  return ctx;
}
