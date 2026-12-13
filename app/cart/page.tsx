import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Trash2 } from 'lucide-react';
import { enforceReaderRole } from '@/lib/auth/roles';
import { formatPHP, resolveCoverUrl } from '@/lib/commerce';
import BookCover from '@/components/ui/BookCover';
import { changeCart } from '../shop/actions';

export const dynamic = 'force-dynamic';

export default async function Cart({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { supabase: sb, user } = await enforceReaderRole({ requireAuth: true });
  if (!user) redirect('/login');

  const { data: items, error } = await sb
    .from('cart_items')
    .select('id,quantity,edition,products(title,cover_path,format,price,digital_price,stock)')
    .eq('user_id', user.id);

  const rows = (items ?? []).map((i) => {
    const product = Array.isArray(i.products) ? i.products[0] : i.products;
    const unitPrice =
      i.edition === 'digital' && Number(product?.digital_price ?? 0) > 0
        ? Number(product?.digital_price ?? 0)
        : Number(product?.price ?? 0);
    return { ...i, product, unitPrice };
  });
  const total = rows.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  return (
    <>
      <nav className="stepper" aria-label="Order progress">
        <span className="is-current">1. Shopping Cart</span>
        <span>→</span>
        <span>2. Delivery &amp; Payment</span>
        <span>→</span>
        <span>3. Confirmation</span>
      </nav>

      <div className="section-head" style={{ marginTop: 0 }}>
        <h1>Shopping Cart</h1>
        <Link className="section-link" href="/shop">
          Continue shopping
        </Link>
      </div>

      {(await searchParams).error && (
        <p className="alert" role="alert">
          Unable to update cart. Check quantity and stock.
        </p>
      )}

      {error ? (
        <p className="alert">Unable to load cart.</p>
      ) : !rows.length ? (
        <div className="empty-state">
          <h2>Your cart is empty</h2>
          <p>Browse print volumes, digital books, and collectibles in the bookstore.</p>
          <Link className="btn" href="/shop">
            Browse bookstore
          </Link>
        </div>
      ) : (
        <div className="checkout-grid">
          <div className="cart-list">
            {rows.map((i) => (
              <article className="cart-item" key={i.id}>
                <BookCover
                  title={i.product?.title ?? 'Book'}
                  coverUrl={resolveCoverUrl(sb, i.product?.cover_path)}
                  kicker={i.edition.toUpperCase()}
                  size="sm"
                />
                <div style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block', fontSize: 15 }}>
                    {i.product?.title ?? 'Unavailable product'}
                  </strong>
                  <span className="muted" style={{ fontSize: 13 }}>
                    {i.edition === 'digital' ? 'Digital edition' : 'Physical edition'} ·{' '}
                    {formatPHP(i.unitPrice)} each
                  </span>
                </div>
                <div className="cart-item-actions">
                  <form action={changeCart} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input type="hidden" name="id" value={i.id} />
                    <input
                      type="number"
                      name="quantity"
                      min="0"
                      max="50"
                      defaultValue={i.quantity}
                      aria-label="Quantity"
                      required
                    />
                    <button className="btn btn-sm btn-ghost" type="submit">
                      Update
                    </button>
                  </form>
                  <form action={changeCart}>
                    <input type="hidden" name="id" value={i.id} />
                    <input type="hidden" name="quantity" value="0" />
                    <button
                      className="btn btn-sm btn-ghost"
                      type="submit"
                      aria-label="Remove item"
                    >
                      <Trash2 className="ico-sm" />
                    </button>
                  </form>
                </div>
              </article>
            ))}
          </div>

          <aside className="checkout-panel">
            <h2>Order Summary</h2>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="muted">Items ({rows.reduce((n, r) => n + r.quantity, 0)})</span>
              <strong>{formatPHP(total)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="muted">Shipping</span>
              <strong>Free</strong>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                paddingTop: 12,
                borderTop: '1px solid var(--lx-border)',
                fontSize: 18,
              }}
            >
              <strong>Total</strong>
              <strong style={{ color: 'var(--lx-accent)' }}>{formatPHP(total)}</strong>
            </div>
            <Link className="btn" href="/checkout" style={{ width: '100%' }}>
              Proceed to checkout <ArrowRight className="ico-sm" />
            </Link>
          </aside>
        </div>
      )}
    </>
  );
}
