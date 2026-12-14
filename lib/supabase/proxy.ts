import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const ADMIN_PREFIX = '/admin';
const STUDIO_PREFIX = '/studio';
const CREATOR_PREFIX = '/creator';
const READER_PROTECTED_PREFIXES = ['/library', '/orders', '/cart', '/checkout'];

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isProtectedPath(pathname: string): boolean {
  return (
    matchesPrefix(pathname, ADMIN_PREFIX) ||
    matchesPrefix(pathname, STUDIO_PREFIX) ||
    matchesPrefix(pathname, CREATOR_PREFIX) ||
    READER_PROTECTED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))
  );
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(
          cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[],
          headers?: Record<string, string>,
        ) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options as Parameters<typeof response.cookies.set>[2]),
          );
          Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  const pathname = request.nextUrl.pathname;
  const protectedRoute = isProtectedPath(pathname);

  if (pathname.startsWith('/api/cron')) {
    return response;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (protectedRoute) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', pathname + request.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  if (pathname === '/auth/signout') {
    return response;
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role,status')
    .eq('id', user.id)
    .maybeSingle();

  const isActive = profile?.status === 'active';
  if (!isActive) {
    await supabase.auth.signOut();
    if (pathname !== '/login') {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set(
        'error',
        'Your account is suspended or inactive. Contact an administrator for assistance.',
      );
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  const role = profile?.role ?? 'customer';

  if (matchesPrefix(pathname, ADMIN_PREFIX) && role !== 'admin') {
    return NextResponse.redirect(new URL(role === 'author' ? '/creator' : '/', request.url));
  }

  if (matchesPrefix(pathname, STUDIO_PREFIX) && role !== 'author' && role !== 'admin') {
    return NextResponse.redirect(new URL('/creator', request.url));
  }

  if (matchesPrefix(pathname, CREATOR_PREFIX) && role === 'customer') {
    const tab = request.nextUrl.searchParams.get('tab');
    if (tab === 'new-series' || tab === 'upload') {
      return NextResponse.redirect(new URL('/creator', request.url));
    }
  }

  return response;
}
