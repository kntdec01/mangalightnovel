import type { Metadata } from 'next';
import Link from 'next/link';
import Header from '@/components/navigation/Header';
import './globals.css';
import { getAuthContext } from '@/lib/auth/roles';

export const metadata: Metadata = {
  title: 'Loxada Books | Manga & Light Novels',
  description: 'Read, discover, and collect manga and light novels.',
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { supabase, user, profile, role } = await getAuthContext();
  const isReader = !user || role === 'customer';
  const { data: cart } =
    user && isReader
      ? await supabase.from('cart_items').select('quantity').eq('user_id', user.id)
      : { data: null };

  const account = user
    ? {
        name: profile?.display_name || user.email || 'Reader',
        email: user.email || '',
        role: role ?? 'customer',
      }
    : null;

  return (
    <html lang="en">
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@500;600;700&display=swap"
        />
      </head>
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <Header
          account={account}
          count={(cart ?? []).reduce((n, c) => n + Number(c.quantity), 0)}
        />
        <main className="lx-main" id="main-content">
          {children}
        </main>
        <footer className="lx-footer">
          <div className="lx-footer-inner">
            <div>
              <strong>Loxada Books</strong>
              <p className="muted" style={{ fontSize: 13.5, maxWidth: 280 }}>
                {role === 'admin'
                  ? 'Store administration, inventory control, and moderation console.'
                  : role === 'author'
                    ? 'Independent publishing workspace for manga and light novel creators.'
                    : 'Discover serialized manga, light novels, and collector print editions.'}
              </p>
            </div>
            {role === 'admin' ? (
              <>
                <div>
                  <strong>Catalog</strong>
                  <Link href="/admin/products">Products</Link>
                  <Link href="/admin/series">Series &amp; chapters</Link>
                </div>
                <div>
                  <strong>Operations</strong>
                  <Link href="/admin/orders">Orders</Link>
                  <Link href="/admin/authors">Creator applications</Link>
                </div>
                <div>
                  <strong>Insights</strong>
                  <Link href="/admin">Overview</Link>
                  <Link href="/admin/analytics">BI &amp; Analytics</Link>
                </div>
              </>
            ) : role === 'author' ? (
              <>
                <div>
                  <strong>Workspace</strong>
                  <Link href="/creator">Creator Studio</Link>
                </div>
                <div />
                <div />
              </>
            ) : (
              <>
                <div>
                  <strong>Browse</strong>
                  <Link href="/manga">Manga</Link>
                  <Link href="/light-novels">Light novels</Link>
                  <Link href="/shop">Bookstore</Link>
                </div>
                <div>
                  <strong>Publishing</strong>
                  <Link href="/creator">Become a creator</Link>
                </div>
                <div>
                  <strong>Account</strong>
                  <Link href="/library">My library</Link>
                  <Link href="/orders">Orders</Link>
                  <Link href="/cart">Cart</Link>
                </div>
              </>
            )}
            <div className="lx-footer-copy">© {new Date().getFullYear()} Loxada Books</div>
          </div>
        </footer>
      </body>
    </html>
  );
}
