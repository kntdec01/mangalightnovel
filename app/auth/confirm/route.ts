import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

function safeNext(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') ? value : '/';
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const supabase = await createClient();
  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  const next = safeNext(url.searchParams.get('next') || '/update-password');

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(new URL('/forgot-password?error=' + encodeURIComponent('This reset link is invalid or expired. Request a new one.'), url.origin));
    }
  } else if (tokenHash) {
    if (type !== 'recovery') {
      return NextResponse.redirect(new URL('/forgot-password?error=' + encodeURIComponent('This is not a valid password recovery link.'), url.origin));
    }
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
    if (error) {
      return NextResponse.redirect(new URL('/forgot-password?error=' + encodeURIComponent('This reset link is invalid or expired. Request a new one.'), url.origin));
    }
  } else {
    return NextResponse.redirect(new URL('/forgot-password?error=' + encodeURIComponent('The reset link is incomplete. Request a new one.'), url.origin));
  }

  return NextResponse.redirect(new URL(next, url.origin));
}
