import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { formatPHP } from '@/lib/commerce';
import { changeCart } from '../shop/actions';

export const dynamic = 'force-dynamic';

export default async function Cart({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');

  const { data: items, error } = await sb
    .from('cart_items')
    .select('id,quantity,edition,products(title,price,digital_price,stock)')
    .eq('user_id', user.id);

  const rows = (items ?? []).map((i) => {
    const product = Array.isArray(i.products) ? i.products[0] : i.products;
    const unitPrice = i.edition === 'digital' && Number(product?.digital_price ?? 0) > 0
      ? Number(product?.digital_price ?? 0)
      : Number(product?.price ?? 0);
    return { ...i, product, unitPrice };
  });
  const total = rows.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  return (
    <>
      <div className="sectionhead">
        <h1>Shopping cart</h1>
        <Link href="/shop">Continue shopping</Link>
      </div>
      {(await searchParams).error && <p className="alert" role="alert">Unable to update cart. Check quantity and stock.</p>}
      {error ? (
        <p>Unable to load cart.</p>
      ) : !rows.length ? (
        <div className="empty-state">
          <p>Your cart is empty.</p>
          <Link className="button" href="/shop">Browse bookstore</Link>
        </div>
      ) : (
        <>
          {rows.map((i) => (
            <article className="title-card" key={i.id}>
              <h3>{i.product?.title ?? 'Unavailable product'}</h3>
              <p>{i.edition === 'digital' ? 'Digital edition' : 'Physical edition'} · {formatPHP(i.unitPrice)}</p>
              <form action={changeCart}>
                <input type="hidden" name="id" value={i.id} />
                <label>Quantity
                  <input type="number" name="quantity" min="0" max="50" defaultValue={i.quantity} required />
                </label>
                <button className="button">Update</button>
              </form>
              <form action={changeCart}>
                <input type="hidden" name="id" value={i.id} />
                <input type="hidden" name="quantity" value="0" />
                <button className="button button-ghost">Remove</button>
              </form>
            </article>
          ))}
          <h2>Subtotal: {formatPHP(total)}</h2>
          <Link className="button" href="/checkout">Proceed to checkout</Link>
        </>
      )}
    </>
  );
}
