'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Library,
  LogOut,
  Menu,
  Package,
  PenTool,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Store,
  X,
} from 'lucide-react';

type Props = {
  account: { name: string; email: string; role: string } | null;
  count: number;
};

export default function Header({ account, count }: Props) {
  const path = usePathname();
  const [menu, setMenu] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const root = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const drawer = useRef<HTMLDialogElement>(null);

  const admin = account?.role === 'admin';
  const author = account?.role === 'author';
  const reader = !admin && !author;
  const storefront = path === '/' || ['/shop', '/manga', '/light-novels', '/series', '/read'].some(p => path === p || path.startsWith(p + '/'));

  const adminLinks: [string, string][] = [
    ['Overview', '/admin'],
    ['Products', '/admin/products'],
    ['Orders', '/admin/orders'],
    ['Series & chapters', '/admin/series'],
    ['Creator applications', '/admin/authors'],
    ['Analytics', '/admin/analytics'],
  ];

  const links: [string, string][] = !reader && storefront
    ? [[admin ? 'Admin overview' : 'Creator Studio', admin ? '/admin' : '/creator'], ['Home', '/'], ['Store', '/shop']]
    : admin
    ? [...adminLinks, ['Browse store', '/']]
    : author
      ? [['Creator Studio', '/creator'], ['Browse store', '/']]
      : [
          ['Home', '/'],
          ['Store', '/shop'],
          ['Library', account ? '/library' : '/login'],
          ...(account
            ? [
                ['Orders', '/orders'] as [string, string],
                ['Become a creator', '/creator'] as [string, string],
              ]
            : []),
        ];

  const brandHref = storefront ? '/' : admin ? '/admin' : author ? '/creator' : '/';

  useEffect(() => {
    setMenu('');
    drawer.current?.close();
  }, [path]);

  useEffect(() => {
    const scroll = () => setScrolled(window.scrollY > 8);
    scroll();
    window.addEventListener('scroll', scroll, { passive: true });
    return () => window.removeEventListener('scroll', scroll);
  }, []);

  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setMenu('');
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu('');
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key);
    };
  }, []);

  function nav(label: string, href: string) {
    const active =
      href === '/' || href === '/admin' || href === '/creator'
        ? path === href
        : href !== '/login' && (path === href || path.startsWith(href + '/'));
    return (
      <Link
        key={href + label}
        href={href}
        onClick={() => {
          setMenu('');
          drawer.current?.close();
        }}
        className={active ? 'is-active' : ''}
        aria-current={active ? 'page' : undefined}
      >
        {label}
      </Link>
    );
  }

  function toggle(name: string, e: React.MouseEvent<HTMLButtonElement>) {
    trigger.current = e.currentTarget;
    setMenu(menu === name ? '' : name);
  }

  return (
    <header ref={root} className={'lx-header' + (scrolled ? ' has-shadow' : '')}>
      <div className="lx-header-inner">
        <Link href={brandHref} className="lx-brand">
          <span className="lx-brand-mark">L</span>
          <span>
            <strong>Loxada Books</strong>
            <small>
              {admin ? 'Operations Console' : author ? 'Creator Studio' : 'Stories worth discovering'}
            </small>
          </span>
        </Link>

        <nav className="lx-nav" aria-label="Primary navigation">
          {links.map(([l, h]) => nav(l, h))}
          {(reader || storefront) && (
            <div className="lx-pop">
              <button
                type="button"
                className="lx-nav-btn"
                aria-expanded={menu === 'browse'}
                aria-haspopup="true"
                onClick={(e) => toggle('browse', e)}
              >
                Browse <ChevronDown className="ico-sm" />
              </button>
              {menu === 'browse' && (
                <div className="lx-dropdown">
                  <Link href="/manga" onClick={() => setMenu('')}>
                    <BookOpen className="ico-sm" /> Manga
                  </Link>
                  <Link href="/light-novels" onClick={() => setMenu('')}>
                    <Library className="ico-sm" /> Light novels
                  </Link>
                </div>
              )}
            </div>
          )}
        </nav>

        {reader && (
          <>
            <form className="lx-search" action="/manga" role="search">
              <Search className="ico-sm" />
              <input type="search" name="q" placeholder="Search titles…" aria-label="Search titles" />
            </form>
            <Link className="lx-cart-btn" href="/cart" aria-label={`Shopping cart (${count} items)`}>
              <ShoppingCart className="ico-sm" />
              <span>Cart</span>
              {count > 0 && <span className="lx-cart-count">{count}</span>}
            </Link>
          </>
        )}

        {account ? (
          <div className="lx-pop">
            <button
              type="button"
              className="lx-avatar"
              aria-label="Account menu"
              aria-haspopup="true"
              aria-expanded={menu === 'account'}
              onClick={(e) => toggle('account', e)}
            >
              <span className="lx-avatar-dot">{account.name.slice(0, 1).toUpperCase()}</span>
              <ChevronDown className="ico-sm" />
            </button>
            {menu === 'account' && (
              <div className="lx-dropdown">
                <div className="lx-dropdown-head">
                  <strong>{account.name}</strong>
                  <small>{account.email}</small>
                  <span className="pill" style={{ justifySelf: 'start', marginTop: 4 }}>
                    {account.role}
                  </span>
                </div>
                {admin && (
                  <Link href="/admin" onClick={() => setMenu('')}>
                    <ShieldCheck className="ico-sm" /> Admin overview
                  </Link>
                )}
                {author && (
                  <Link href="/creator" onClick={() => setMenu('')}>
                    <PenTool className="ico-sm" /> Creator Studio
                  </Link>
                )}
                {reader && (
                  <>
                    <Link href="/library" onClick={() => setMenu('')}>
                      <Library className="ico-sm" /> My library
                    </Link>
                    <Link href="/orders" onClick={() => setMenu('')}>
                      <Package className="ico-sm" /> My orders
                    </Link>
                    <Link href="/shop" onClick={() => setMenu('')}>
                      <Store className="ico-sm" /> Bookstore
                    </Link>
                  </>
                )}
                <form action="/auth/signout" method="post">
                  <button type="submit">
                    <LogOut className="ico-sm" /> Log out
                  </button>
                </form>
              </div>
            )}
          </div>
        ) : (
          <div className="lx-guest">
            <Link className="btn btn-sm btn-ghost" href="/login">
              Log in
            </Link>
            <Link className="btn btn-sm" href="/signup">
              Create account
            </Link>
          </div>
        )}

        <button
          type="button"
          className="lx-hamburger"
          aria-label="Open navigation"
          onClick={() => drawer.current?.showModal()}
        >
          <Menu className="ico" />
        </button>
      </div>

      <dialog
        ref={drawer}
        className="lx-drawer"
        onClick={(e) => {
          if (e.target === e.currentTarget) drawer.current?.close();
        }}
      >
        <div className="lx-drawer-head">
          <strong>Loxada Books</strong>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => drawer.current?.close()}
            autoFocus
            aria-label="Close navigation"
          >
            <X className="ico-sm" />
          </button>
        </div>
        <nav aria-label="Mobile navigation">
          {links.map(([l, h]) => nav(l, h))}
          {(reader || storefront) && (
            <>
              <Link href="/manga" onClick={() => drawer.current?.close()}>
                <BookOpen className="ico-sm" /> Manga
              </Link>
              <Link href="/light-novels" onClick={() => drawer.current?.close()}>
                <Library className="ico-sm" /> Light novels
              </Link>
              {reader && <Link href="/cart" onClick={() => drawer.current?.close()}>
                <ShoppingBag className="ico-sm" /> Cart ({count})
              </Link>}
            </>
          )}
          {!account && (
            <>
              {nav('Log in', '/login')}
              {nav('Create account', '/signup')}
            </>
          )}
        </nav>
      </dialog>
    </header>
  );
}
