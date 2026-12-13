import Link from 'next/link';
import { enforceReaderRole } from '@/lib/auth/roles';
import { formatPHP, resolveCoverUrl } from '@/lib/commerce';
import { addCart } from './actions';

export const dynamic = 'force-dynamic';

export default async function Shop({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { supabase: sb } = await enforceReaderRole();
  const [{ data: products, error }, params] = await Promise.all([
    sb
      .from('products')
      .select('id,title,slug,format,cover_path,price,digital_price,stock')
      .eq('status', 'active')
      .order('title'),
    searchParams,
  ]);

  return (
    <>
      <div className="sectionhead">
        <h1>Bookstore</h1>
      </div>
      {params.error && (
        <p className="alert" role="alert">
          {params.error === 'stock'
            ? 'Requested quantity exceeds available stock.'
            : 'Unable to add item to cart.'}
        </p>
      )}
      {error ? (
        <p>Unable to load the bookstore. Please try again.</p>
      ) : !products?.length ? (
        <div className="catalog-empty">
          <h2>No products available yet</h2>
          <p>Books will appear here once an administrator adds active products.</p>
          <Link className="button" href="/manga">Browse manga</Link>
        </div>
      ) : (
        <div className="cover-grid">
          {products.map((p) => {
            const coverUrl = resolveCoverUrl(sb, p.cover_path);
            const hasDigital = Number(p.digital_price) > 0;
            return (
              <article id={`product-${p.id}`} className="title-card" key={p.id}>
                {coverUrl && <img alt={p.title} src={coverUrl} />}
                <h3>{p.title}</h3>
                <span className="fmt-badge">{p.format}</span>
                <p className="price-badge">{formatPHP(Number(p.price))}</p>
                {hasDigital && <p className="muted">Digital: {formatPHP(Number(p.digital_price))}</p>}
                <p>{p.stock > 0 ? `${p.stock} in stock` : 'Physical out of stock'}</p>
                <form action={addCart}>
                  <input type="hidden" name="id" value={p.id} />
                  {hasDigital ? (
                    <select name="edition" aria-label="Edition" defaultValue={p.stock > 0 ? 'physical' : 'digital'}>
                      {p.stock > 0 && <option value="physical">Physical</option>}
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
                  />
                  <button className="button" disabled={p.stock < 1 && !hasDigital}>Add to cart</button>
                </form>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
