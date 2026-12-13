'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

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

  const adminLinks: [string, string][] = [
    ['Overview', '/admin'],
    ['Products', '/admin/products'],
    ['Orders', '/admin/orders'],
    ['Series & chapters', '/admin/series'],
    ['Creator applications', '/admin/authors'],
    ['Analytics', '/admin/analytics'],
  ];

  const links: [string, string][] = admin
    ? adminLinks
    : author
      ? [['Creator Studio', '/creator']]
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

  const brandHref = admin ? '/admin' : author ? '/creator' : '/';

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
    <header ref={root} className={'editorial-header' + (scrolled ? ' has-shadow' : '')}>
      <div className="editorial-main">
        <Link href={brandHref} className="editorial-brand">
          <span className="brand-mark">L</span>
          <span>
            <strong>Loxada Books</strong>
            <small>
              {admin ? 'Administration' : author ? 'Creator Studio' : 'Stories worth discovering.'}
            </small>
          </span>
        </Link>

        {reader && (
          <>
            <form className="editorial-search" action="/manga">
              <input type="search" name="q" placeholder="Search titles" aria-label="Search titles" />
            </form>
            <Link className="editorial-cart" href="/cart">
              Cart ({count})
            </Link>
          </>
        )}

        {account ? (
          <div className="editorial-pop">
            <button
              className="editorial-avatar"
              aria-label="Account menu"
              aria-haspopup="true"
              aria-expanded={menu === 'account'}
              onClick={(e) => toggle('account', e)}
            >
              {account.name.slice(0, 1).toUpperCase()}
            </button>
            {menu === 'account' && (
              <div className="editorial-dropdown">
                <strong>{account.name}</strong>
                <small>{account.email}</small>
                <span className="editorial-role">{account.role}</span>
                {admin && nav('Admin overview', '/admin')}
                {author && nav('Creator Studio', '/creator')}
                {reader && (
                  <>
                    {nav('My library', '/library')}
                    {nav('Orders', '/orders')}
                  </>
                )}
                <form action="/auth/signout" method="post">
                  <button>Log out</button>
                </form>
              </div>
            )}
          </div>
        ) : (
          <div className="editorial-guest">
            <Link className="button button-ghost" href="/login">
              Log in
            </Link>
            <Link className="button" href="/signup">
              Create account
            </Link>
          </div>
        )}

        <button
          className="editorial-hamburger"
          aria-label="Open navigation"
          onClick={() => drawer.current?.showModal()}
        >
          ☰
        </button>
      </div>

      <nav className="editorial-nav" aria-label="Primary navigation">
        {links.map(([l, h]) => nav(l, h))}
        {reader && (
          <div className="editorial-pop">
            <button
              aria-expanded={menu === 'browse'}
              aria-haspopup="true"
              onClick={(e) => toggle('browse', e)}
            >
              Browse ▾
            </button>
            {menu === 'browse' && (
              <div className="editorial-dropdown">
                {nav('Manga', '/manga')}
                {nav('Light novels', '/light-novels')}
              </div>
            )}
          </div>
        )}
      </nav>

      <dialog
        ref={drawer}
        className="editorial-drawer"
        onClick={(e) => {
          if (e.target === e.currentTarget) drawer.current?.close();
        }}
      >
        <div>
          <button onClick={() => drawer.current?.close()} autoFocus>
            Close ×
          </button>
          <nav aria-label="Mobile navigation">
            {links.map(([l, h]) => nav(l, h))}
            {reader && (
              <>
                {nav('Manga', '/manga')}
                {nav('Light novels', '/light-novels')}
              </>
            )}
            {!account && (
              <>
                {nav('Log in', '/login')}
                {nav('Create account', '/signup')}
              </>
            )}
          </nav>
        </div>
      </dialog>
    </header>
  );
}
