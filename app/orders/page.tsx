import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Package } from 'lucide-react';
import { enforceReaderRole } from '@/lib/auth/roles';
import { formatPHP } from '@/lib/commerce';

export const dynamic = 'force-dynamic';

export default async function Orders({
  searchParams,
}: {
  searchParams: Promise<{ placed?: string }>;
}) {
  const { supabase, user } = await enforceReaderRole({ requireAuth: true });
  if (!user) redirect('/login');

  const params = await searchParams;
  const { data: orders, error } = await supabase
    .from('orders')
    .select(
      'id,order_number,total,payment_method,payment_status,order_status,recipient,shipping_address,created_at,order_items(id,title_snapshot,quantity,unit_price,edition)',
    )
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  return (
    <>
      <div className="section-head" style={{ marginTop: 0 }}>
        <div>
          <p className="eyebrow">ORDER HISTORY</p>
          <h1>My Purchases</h1>
        </div>
        <Link className="btn" href="/shop">
          <Package className="ico-sm" /> Bookstore
        </Link>
      </div>

      {params.placed === 'online' && (
        <p className="notice" role="status">
          Order placed. Payment status will update once confirmed, and any digital items will unlock
          in My Library.
        </p>
      )}
      {params.placed === 'cod' && (
        <p className="notice" role="status">
          Cash-on-delivery order placed. Payment is due when the physical order is delivered.
        </p>
      )}

      {error ? (
        <p className="alert">Unable to load purchases.</p>
      ) : !orders?.length ? (
        <div className="catalog-empty">
          <h2>No purchases yet</h2>
          <p>Your bookstore orders and digital editions will appear here.</p>
          <Link className="btn" href="/shop">
            Browse the bookstore
          </Link>
        </div>
      ) : (
        orders.map((order: any) => (
          <article className="order-card" key={order.id}>
            <div className="order-head">
              <div>
                <strong>{order.order_number}</strong>
                <span className="muted" style={{ marginLeft: 10, fontSize: 13 }}>
                  {new Date(order.created_at).toLocaleDateString('en-PH', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}{' '}
                  · {order.payment_method}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span className={`pill pill-${order.order_status}`}>{order.order_status}</span>
                <span className={`pill pill-${order.payment_status}`}>{order.payment_status}</span>
              </div>
            </div>

            <div className="order-body">
{order.payment_status === "paid" && <Link className="btn btn-sm" href={`/orders/receipt/${order.id}`}>View purchase receipt</Link>}
              {order.recipient && (
                <p className="muted" style={{ fontSize: 13, margin: 0 }}>
                  Deliver to <strong>{order.recipient}</strong> · {order.shipping_address}
                </p>
              )}
              {!!order.order_items?.length && (
                <div>
                  {order.order_items.map((item: any) => (
                    <div className="order-line" key={item.id}>
                      <span>
                        {item.title_snapshot} ({item.edition}) × {item.quantity}
                      </span>
                      <strong>{formatPHP(Number(item.unit_price) * item.quantity)}</strong>
                    </div>
                  ))}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', fontSize: 16 }}>
                <span>
                  Total:{' '}
                  <strong style={{ color: 'var(--lx-accent)' }}>
                    {formatPHP(Number(order.total))}
                  </strong>
                </span>
              </div>
            </div>
          </article>
        ))
      )}
    </>
  );
}
