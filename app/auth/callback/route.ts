import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
 const url=new URL(request.url);
 const code=url.searchParams.get('code');
 if(!code) return NextResponse.redirect(new URL('/login?error='+encodeURIComponent('Confirmation link is missing or expired.'),url.origin));
 if(code) {
  const supabase=await createClient();
  const {error}=await supabase.auth.exchangeCodeForSession(code);
  if(error) return NextResponse.redirect(new URL('/forgot-password?error='+encodeURIComponent('This link is invalid or expired. Request a new one.'),url.origin));
 }
 const requestedNext=url.searchParams.get('next');
 const next=requestedNext && requestedNext.startsWith('/') && !requestedNext.startsWith('//') && !requestedNext.includes('\\') ? requestedNext : '/';
 return NextResponse.redirect(new URL(next,url.origin));
}
