import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { formatPHP } from '@/lib/commerce';

export const dynamic = 'force-dynamic';

export default async function Orders({ searchParams }: {
  searchParams: Promise<{ placed?: string }>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const params = await searchParams;
  const { data: orders, error } = await supabase
    .from('orders')
    .select('id,order_number,total,payment_method,payment_status,order_status,recipient,shipping_address,created_at,order_items(id,title_snapshot,quantity,unit_price,edition)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  return (
    <>
      <div className="sectionhead">
        <h1>My Purchases</h1>
        <Link className="button" href="/shop">Bookstore</Link>
      </div>
      {params.placed === 'online' && (
        <p className="notice" role="status">
          Order placed. Payment status will update once confirmed, and any digital items will unlock in My Library.
        </p>
      )}
      {params.placed === 'cod' && (
        <p className="notice" role="status">
          Cash-on-delivery order placed. Payment is due when the physical order is delivered.
        </p>
      )}
      {error ? (
        <p>Unable to load purchases.</p>
      ) : !orders?.length ? (
        <div className="catalog-empty">
          <h2>No purchases yet</h2>
          <Link href="/shop">Browse the bookstore</Link>
        </div>
      ) : (
        orders.map((order: any) => (
          <article className="title-card order-card" key={order.id}>
            <h2>{order.order_number}</h2>
            <p>{new Date(order.created_at).toLocaleDateString('en-PH')} · {order.payment_method}</p>
            <p>Order: <strong>{order.order_status}</strong> · Payment: <strong>{order.payment_status}</strong></p>
            {order.recipient && <p className="muted">Deliver to {order.recipient} · {order.shipping_address}</p>}
            {!!order.order_items?.length && (
              <div className="order-items">
                {order.order_items.map((item: any) => (
                  <p key={item.id}>
                    <span>{item.title_snapshot} ({item.edition}) × {item.quantity}</span>
                    <span>{formatPHP(Number(item.unit_price) * item.quantity)}</span>
                  </p>
                ))}
              </div>
            )}
            <strong>Total {formatPHP(Number(order.total))}</strong>
          </article>
        ))
      )}
    </>
  );
}
