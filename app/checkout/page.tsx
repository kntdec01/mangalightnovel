import Link from 'next/link';
import { redirect } from 'next/navigation';
import { enforceReaderRole } from '@/lib/auth/roles';
import { formatPHP } from '@/lib/commerce';
import { checkout } from './actions';

export const dynamic = 'force-dynamic';

const checkoutErrors: Record<string, string> = {
  details: 'Check the recipient, phone number, and delivery address.',
  method: 'Choose a supported payment method.',
  order: 'We could not create the order. Check that the cart is not empty and items are in stock.',
};

export default async function Checkout({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase, user } = await enforceReaderRole({ requireAuth: true });
  if (!user) redirect('/login');

  const { data: items, error } = await supabase
    .from('cart_items')
    .select('quantity,edition,products(title,price,digital_price)')
    .eq('user_id', user.id);

  const rows = (items ?? []).map((item) => {
    const product = Array.isArray(item.products) ? item.products[0] : item.products;
    const unitPrice =
      item.edition === 'digital' && Number(product?.digital_price ?? 0) > 0
        ? Number(product?.digital_price ?? 0)
        : Number(product?.price ?? 0);
    return { ...item, product, unitPrice };
  });

  const physicalCart = rows.length > 0 && rows.every((item) => item.edition === 'physical');
  const subtotal = rows.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const params = await searchParams;

  return (
    <>
      <nav className="stepper" aria-label="Order progress">
        <Link href="/cart">1. Shopping Cart</Link>
        <span>→</span>
        <span className="is-current">2. Delivery &amp; Payment</span>
        <span>→</span>
        <span>3. Confirmation</span>
      </nav>

      <div className="section-head" style={{ marginTop: 0 }}>
        <h1>Checkout</h1>
        <Link className="section-link" href="/cart">
          Back to cart
        </Link>
      </div>

      {params.error && (
        <p className="alert" role="alert">
          {checkoutErrors[params.error] ??
            'Checkout could not be completed. Review your details and try again.'}
        </p>
      )}

      {error || !rows.length ? (
        <div className="empty-state">
          <p>{error ? 'Your cart is unavailable. Please try again.' : 'Your cart is empty.'}</p>
          <Link className="btn" href="/shop">
            Browse bookstore
          </Link>
        </div>
      ) : (
        <div className="checkout-grid">
          <form className="checkout-panel" action={checkout}>
            <h2>Delivery details</h2>
            <label>
              Recipient
              <input name="recipient" required minLength={2} maxLength={100} autoComplete="name" />
            </label>
            <label>
              Phone
              <input
                name="phone"
                type="tel"
                required
                minLength={7}
                maxLength={30}
                autoComplete="tel"
              />
            </label>
            <label>
              Delivery address
              <textarea
                name="address"
                required
                minLength={10}
                maxLength={500}
                autoComplete="street-address"
              />
            </label>
            <fieldset className="pay-options">
              <legend>Payment method</legend>
              <label className="pay-choice">
                <input type="radio" name="method" value="GCash" defaultChecked />
                <span>
                  GCash (demo)
                  <small>Demo payment only. No money is collected; staff confirmation is required.</small>
                </span>
              </label>
              <label className="pay-choice">
                <input type="radio" name="method" value="Maya" />
                <span>
                  Maya (demo)
                  <small>Demo payment only. No money is collected; staff confirmation is required.</small>
                </span>
              </label>
              <label className="pay-choice">
                <input type="radio" name="method" value="Card" />
                <span>Card (demo)<small>No real card details or charges. Pending staff confirmation.</small></span>
              </label>
              {physicalCart && (
                <label className="pay-choice">
                  <input type="radio" name="method" value="COD" />
                  <span>
                    Cash on delivery (physical items only)
                    <small>Pay cash when the physical order is delivered.</small>
                  </span>
                </label>
              )}
            </fieldset>
            <button className="btn" type="submit" style={{ width: '100%' }}>
              Place order
            </button>
          </form>

          <aside className="checkout-panel">
            <h2>Order Summary</h2>
            <div style={{ display: 'grid', gap: 8 }}>
              {rows.map((item, index) => (
                <div
                  key={index}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 10,
                    fontSize: 14,
                  }}
                >
                  <span>
                    {item.product?.title ?? 'Unavailable'} ({item.edition}) × {item.quantity}
                  </span>
                  <strong>{formatPHP(item.unitPrice * item.quantity)}</strong>
                </div>
              ))}
            </div>
            <div
              style={{
                borderTop: '1px solid var(--lx-border)',
                paddingTop: 12,
                display: 'grid',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="muted">Subtotal</span>
                <strong>{formatPHP(subtotal)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="muted">Shipping</span>
                <strong>Free</strong>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 18,
                  paddingTop: 6,
                }}
              >
                <strong>Total</strong>
                <strong style={{ color: 'var(--lx-accent)' }}>{formatPHP(subtotal)}</strong>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
