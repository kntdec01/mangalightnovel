import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { enforcePublicBrowse } from '@/lib/auth/roles';
import { formatPHP, resolveCoverUrl } from '@/lib/commerce';
import BookCover from '@/components/ui/BookCover';
import {saveWishlist} from '../wishlist/actions';
import { addCart } from './actions';

export const dynamic = 'force-dynamic';

const FORMATS = ['All', 'Manga', 'Light Novel', 'Merchandise'] as const;

export default async function Shop({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; q?: string; format?: string; category?: string }>;
}) {
  const { supabase: sb, role } = await enforcePublicBrowse();
  const readOnly = role === 'admin' || role === 'author';
  const params = await searchParams;
  const q = (params.q ?? '').trim().slice(0, 80);
  const format = FORMATS.includes((params.format ?? '') as (typeof FORMATS)[number])
    ? params.format!
    : 'All';
  const categorySlug = (params.category ?? '').trim().slice(0, 60);

  const { data: categories } = await sb.from('categories').select('id,name,slug').order('name');
  const activeCat = (categories ?? []).find((c) => c.slug === categorySlug);

  let req = sb
    .from('products')
    .select('id,title,slug,format,genre,category_id,cover_path,price,digital_price,stock,categories(name,slug),product_variants(id,variant_name,price,stock,edition)')
    .eq('status', 'active')
    .order('title');
  if (format !== 'All') req = req.eq('format', format);
  if (activeCat) req = req.eq('category_id', activeCat.id);
  if (q) req = req.ilike('title', `%${q.replace(/[%_]/g, '')}%`);

  const { data: products, error } = await req;

  return (
    <>
      <div className="page-head">
        <p className="eyebrow">LOXADA STORE</p>
        <h1>Bookstore</h1>{!readOnly && <Link className="btn btn-sm" href="/wishlist">My wishlist</Link>}
        {readOnly && <p className="notice">Storefront preview — purchases and wishlist changes are disabled for this role.</p>}
        <p>Collect print volumes, digital editions, and official merchandise.</p>
      </div>

      <nav className="tabs-bar" aria-label="Filter by format">
        {FORMATS.map((fmt) => {
          const href =
            fmt === 'All'
              ? q
                ? `/shop?q=${encodeURIComponent(q)}`
                : '/shop'
              : `/shop?${new URLSearchParams({ format: fmt, ...(q ? { q } : {}) }).toString()}`;
          return (
            <Link key={fmt} href={href} className={format === fmt ? 'is-active' : ''}>
              {fmt}
            </Link>
          );
        })}
      </nav>

      <form className="filter-bar" action="/shop" method="get" role="search">
        {format !== 'All' && <input type="hidden" name="format" value={format} />}
        <input
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Search bookstore titles…"
          aria-label="Search bookstore titles"
        />
        <select name="category" defaultValue={activeCat?.slug ?? ''} aria-label="Category">
          <option value="">All categories</option>
          {(categories ?? []).map((cat) => (
            <option key={cat.id} value={cat.slug ?? ''}>
              {cat.name}
            </option>
          ))}
        </select>
        <button className="btn btn-sm" type="submit">
          Search
        </button>
        {(q || format !== 'All' || activeCat) && (
          <Link className="btn btn-sm btn-ghost" href="/shop">
            Clear
          </Link>
        )}
      </form>

      {params.error && (
        <p className="alert" role="alert">
          {params.error === 'stock'
            ? 'Requested quantity exceeds available stock.'
            : 'Unable to add item to cart.'}
        </p>
      )}

      {error ? (
        <p className="alert">Unable to load the bookstore. Please try again.</p>
      ) : !products?.length ? (
        <div className="catalog-empty">
          <h2>No matching products found</h2>
          <p>Try clearing your filter or browse serialized manga while our shelves restock.</p>
          <Link className="btn" href="/manga">
            Browse manga
          </Link>
        </div>
      ) : (
        <div className="cover-grid">
          {products.map((p) => {
            const coverUrl = resolveCoverUrl(sb, p.cover_path);
            const hasDigital = Number(p.digital_price) > 0;
            const outOfStock = p.stock < 1 && !hasDigital;

            return (
              <article id={`product-${p.id}`} className="shop-card" key={p.id}>
                <BookCover
                  title={p.title}
                  coverUrl={coverUrl}
                  kicker={p.format.toUpperCase()}
                  subtitle={p.genre || 'Collector Edition'}
                >
                  <span className="cover-badge-top">{p.format}</span>
                  <span className="cover-badge-price">{formatPHP(Number(p.price))}</span>
                </BookCover>

                <div style={{ minWidth: 0 }}>
                  <h3 style={{ margin: '0 0 4px', fontSize: 15 }}>{p.title}</h3>
                  <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
                    {(() => {
                      const cat = Array.isArray((p as any).categories)
                        ? (p as any).categories[0]
                        : (p as any).categories;
                      return cat?.name ? `${cat.name} · ` : '';
                    })()}
                    {hasDigital ? `Digital: ${formatPHP(Number(p.digital_price))} · ` : ''}
                    {p.stock > 0 ? `${p.stock} in stock` : 'Print out of stock'}
                  </p>
                  {!!(p as any).product_variants?.length && (
                    <p className="muted" style={{ fontSize: 11.5, margin: '4px 0 0' }}>
                      Editions:{' '}
                      {((p as any).product_variants as { variant_name: string }[])
                        .map((v) => v.variant_name)
                        .join(' / ')}
                    </p>
                  )}
                </div>

                {!readOnly && <><form action={addCart} className="shop-card-form">
                  <input type="hidden" name="id" value={p.id} />
                  <div className="shop-card-row">
                    {hasDigital ? (
                      <select
                        name="edition"
                        aria-label="Edition"
                        defaultValue={p.stock > 0 ? 'physical' : 'digital'}
                      >
                        {p.stock > 0 && <option value="physical">Print</option>}
                        <option value="digital">Digital</option>
                      </select>
                    ) : (
                      <input type="hidden" name="edition" value="physical" />
                    )}
                    <input
                      type="number"
                      name="quantity"
                      min="1"
                      max={hasDigital && p.stock < 1 ? 1 : Math.min(50, Math.max(1, p.stock))}
                      defaultValue="1"
                      aria-label="Quantity"
                      required
                      style={{ width: 72, flex: '0 0 72px' }}
                    />
                  </div>
                  <button className="btn btn-sm" type="submit" disabled={outOfStock}>
                    <ShoppingBag className="ico-sm" /> Add to cart
                  </button>
                </form><form action={saveWishlist}><input type="hidden" name="id" value={p.id}/><button className="btn btn-sm btn-ghost">♡ Save to wishlist</button></form></>}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
