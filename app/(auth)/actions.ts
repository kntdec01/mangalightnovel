'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

async function getSiteUrl() {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '') ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '');

  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === 'https:' || url.protocol === 'http:') return url.origin;
    } catch {
      // Fall back to request headers.
    }
  }

  const hdrs = await headers();
  const host = hdrs.get('x-forwarded-host') || hdrs.get('host');
  const proto = hdrs.get('x-forwarded-proto') || (host?.startsWith('localhost') ? 'http' : 'https');
  if (host) return `${proto}://${host}`;
  return 'http://localhost:3000';
}

export async function signIn(formData: FormData) {
  const email = String(formData.get('email') || '').trim();
  const password = String(formData.get('password') || '');
  const requestedNext = String(formData.get('next') || '/');
  let next = '/';
  try {
    const candidate = new URL(requestedNext, 'https://loxada.invalid');
    if (requestedNext.startsWith('/') && !requestedNext.startsWith('//') &&
        !requestedNext.startsWith('/\\') && candidate.origin === 'https://loxada.invalid') {
      next = candidate.pathname + candidate.search + candidate.hash;
    }
  } catch {
    next = '/';
  }
  if (!email || !password) redirect('/login?error=' + encodeURIComponent('Enter your email and password.'));
  const supabase = await createClient();
  const { data: authData, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect('/login?error=' + encodeURIComponent('Unable to sign in. Check your credentials and email verification, or try again later.'));

  const user = authData.user;
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role,status')
      .eq('id', user.id)
      .maybeSingle();
    if (profile?.status === 'active') {
      if (profile.role === 'admin') {
        redirect(next.startsWith('/admin') ? next : '/admin');
      }
      if (profile.role === 'author') {
        redirect(next.startsWith('/creator') ? next : '/creator');
      }
    }
  }
  if (user?.user_metadata?.creator_intent === true && next === '/') redirect('/creator');
  redirect(next.startsWith('/admin') ? '/' : next);
}

export async function signUp(formData: FormData) {
  const creator = formData.get('account_type') === 'creator';
  const signupPath = creator ? '/signup/creator' : '/signup';
  const display_name = String(formData.get('display_name') || '').trim();
  const email = String(formData.get('email') || '').trim();
  const password = String(formData.get('password') || '');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect(signupPath+'?error=' + encodeURIComponent('Enter a valid email address.'));
  if (!display_name || display_name.length > 100) redirect(signupPath+'?error=' + encodeURIComponent('Enter a display name.'));
  if (password.length < 8) redirect(signupPath+'?error=' + encodeURIComponent('Password must be at least 8 characters.'));
  const supabase = await createClient();
  const siteUrl = await getSiteUrl();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { display_name, ...(creator ? { creator_intent: true } : {}) },
      emailRedirectTo: `${siteUrl}/auth/callback${creator ? '?next=/creator' : ''}`,
    },
  });
  if (error) redirect(signupPath+'?error=' + encodeURIComponent(error.message));
  redirect('/login?'+(creator ? 'next=%2Fcreator&' : '')+'message=' + encodeURIComponent(creator ? 'Confirm your email, then log in to submit your creator application.' : 'Check your email to confirm your account.'));
}

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get('email') || '').trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect('/forgot-password?error=' + encodeURIComponent('Enter a valid email address.'));
  }
  const supabase = await createClient();
  const siteUrl = await getSiteUrl();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/auth/confirm?next=/update-password`,
  });
  if (error) redirect('/forgot-password?error=' + encodeURIComponent('Unable to send a reset link right now. Please try again later.'));
  redirect('/forgot-password?message=' + encodeURIComponent('If an account exists for that email, a reset link has been sent. Open the link in your inbox.'));
}

export async function updatePassword(formData: FormData) {
  const password = String(formData.get('password') || '');
  const confirmPassword = String(formData.get('confirm_password') || '');
  if (password.length < 8) redirect('/update-password?error=' + encodeURIComponent('Password must be at least 8 characters.'));
  if (password !== confirmPassword) redirect('/update-password?error=' + encodeURIComponent('The passwords do not match.'));
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/forgot-password?error=' + encodeURIComponent('Your reset session is missing or expired. Request a new reset link.'));
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect('/update-password?error=' + encodeURIComponent(error.message));
  await supabase.auth.signOut();
  redirect('/login?message=' + encodeURIComponent('Your password has been updated. You can now log in.'));
}
