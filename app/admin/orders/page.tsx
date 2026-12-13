import { advanceOrder, confirmPayment } from './actions';
import { createClient } from '@/lib/supabase/server';
import { formatPHP } from '@/lib/commerce';

export const dynamic = 'force-dynamic';

export default async function Orders({ searchParams }: { searchParams: Promise<{ error?: string; message?: string }> }) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('orders')
    .select('id,order_number,total,order_status,payment_status,payment_method,recipient,created_at')
    .order('created_at', { ascending: false });
  const params = await searchParams;

  const transitions: Record<string, string[]> = {
    placed: ['processing', 'cancelled'],
    processing: ['packed', 'cancelled'],
    packed: ['shipped', 'cancelled'],
    shipped: ['delivered'],
  };

  return (
    <section className="checkout-panel">
      <h1>Orders</h1>
      {params.error && <p className="alert" role="alert">Order update rejected.</p>}
      {params.message && <p className="notice" role="status">{params.message}</p>}
      {error ? (
        <p>Unable to load orders.</p>
      ) : !data?.length ? (
        <p>No orders recorded yet.</p>
      ) : (
        data.map((order) => (
          <article className="admin-panel" key={order.id}>
            <strong>{order.order_number}</strong>
            <p>
              {formatPHP(Number(order.total))} · {order.payment_method} · Order: <strong>{order.order_status}</strong> · Payment: <strong>{order.payment_status}</strong>
            </p>
            {order.recipient && <p className="muted">Recipient: {order.recipient} · {new Date(order.created_at).toLocaleDateString('en-PH')}</p>}
            <div className="catalog-toolbar">
              {order.payment_status === 'pending' && order.order_status !== 'cancelled' && (
                <form action={confirmPayment}>
                  <input type="hidden" name="id" value={order.id} />
                  <button className="button" type="submit">Confirm payment</button>
                </form>
              )}
              {!!transitions[order.order_status]?.length && (
                <form action={advanceOrder} className="catalog-toolbar">
                  <input type="hidden" name="id" value={order.id} />
                  {transitions[order.order_status].map((next) => (
                    <button className="button button-ghost" key={next} name="next" value={next}>
                      Mark {next}
                    </button>
                  ))}
                </form>
              )}
            </div>
          </article>
        ))
      )}
    </section>
  );
}
