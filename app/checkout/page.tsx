import Link from 'next/link';
import { redirect } from 'next/navigation';
import { formatPHP } from '@/lib/commerce';
import { createClient } from '@/lib/supabase/server';
import { checkout } from './actions';

export const dynamic = 'force-dynamic';

const checkoutErrors: Record<string, string> = {
  details: 'Check the recipient, phone number, and delivery address.',
  method: 'Choose a supported payment method.',
  order: 'We could not create the order. Check that the cart is not empty and items are in stock.',
};

export default async function Checkout({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: items, error } = await supabase
    .from('cart_items')
    .select('quantity,edition,products(title,price,digital_price)')
    .eq('user_id', user.id);

  const rows = (items ?? []).map((item) => {
    const product = Array.isArray(item.products) ? item.products[0] : item.products;
    const unitPrice = item.edition === 'digital' && Number(product?.digital_price ?? 0) > 0
      ? Number(product?.digital_price ?? 0)
      : Number(product?.price ?? 0);
    return { ...item, product, unitPrice };
  });

  const physicalCart = rows.length > 0 && rows.every((item) => item.edition === 'physical');
  const subtotal = rows.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const params = await searchParams;

  return (
    <>
      <div className="sectionhead">
        <h1>Checkout</h1>
        <Link href="/cart">Back to cart</Link>
      </div>
      {params.error && (
        <p className="alert" role="alert">
          {checkoutErrors[params.error] ?? 'Checkout could not be completed. Review your details and try again.'}
        </p>
      )}
      {error || !rows.length ? (
        <p>{error ? 'Your cart is unavailable. Please try again.' : 'Your cart is empty.'}</p>
      ) : (
        <div className="checkout-grid">
          <form className="checkout-panel" action={checkout}>
            <h2>Delivery details</h2>
            <label>Recipient<input name="recipient" required minLength={2} maxLength={100} autoComplete="name" /></label>
            <label>Phone<input name="phone" type="tel" required minLength={7} maxLength={30} autoComplete="tel" /></label>
            <label>Delivery address<textarea name="address" required minLength={10} maxLength={500} autoComplete="street-address" /></label>
            <fieldset className="checkout-payment-options">
              <legend>Payment method</legend>
              <label>
                <input type="radio" name="method" value="GCash" defaultChecked />
                <span>GCash</span>
              </label>
              <small>Order is placed with pending payment confirmation by our team.</small>
              <label>
                <input type="radio" name="method" value="Maya" />
                <span>Maya</span>
              </label>
              <small>Order is placed with pending payment confirmation by our team.</small>
              {physicalCart && (
                <>
                  <label>
                    <input type="radio" name="method" value="COD" />
                    <span>Cash on delivery (physical items only)</span>
                  </label>
                  <small>Pay cash when the physical order is delivered.</small>
                </>
              )}
            </fieldset>
            <button className="button" type="submit">Place order</button>
          </form>
          <section className="checkout-panel">
            <h2>Order summary</h2>
            {rows.map((item, index) => (
              <p key={index}>
                {item.product?.title ?? 'Unavailable'} ({item.edition}) × {item.quantity} — {formatPHP(item.unitPrice * item.quantity)}
              </p>
            ))}
            <div className="checkout-totals">
              <p>Subtotal <strong>{formatPHP(subtotal)}</strong></p>
              <p>Shipping <strong>Free</strong></p>
              <h3>Total <strong>{formatPHP(subtotal)}</strong></h3>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
