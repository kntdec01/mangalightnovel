import Link from 'next/link';
import { advanceOrder, confirmPayment } from './actions';
import { createClient } from '@/lib/supabase/server';
import { formatPHP } from '@/lib/commerce';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 25;
const STATUSES = ['all', 'placed', 'processing', 'packed', 'shipped', 'delivered', 'cancelled'] as const;

export default async function Orders({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string; status?: string; q?: string; page?: string }>;
}) {
  const supabase = await createClient();
  const params = await searchParams;
  const statusFilter = STATUSES.includes((params.status ?? '') as (typeof STATUSES)[number])
    ? params.status!
    : 'all';
  const q = (params.q ?? '').trim().slice(0, 80);
  const parsedPage = Number(params.page ?? '1');
  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let req = supabase
    .from('orders')
    .select(
      'id,order_number,total,order_status,payment_status,payment_method,recipient,created_at',
      { count: 'exact' },
    )
    .order('created_at', { ascending: false })
    .range(from, to);

  if (statusFilter !== 'all') req = req.eq('order_status', statusFilter);
  if (q) {
    const cleanQ = q.replace(/[,%()]/g, '');
    req = req.or(`order_number.ilike.%${cleanQ}%,recipient.ilike.%${cleanQ}%`);
  }

  const { data, count, error } = await req;
  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const transitions: Record<string, string[]> = {
    placed: ['processing', 'cancelled'],
    processing: ['packed', 'cancelled'],
    packed: ['shipped', 'cancelled'],
    shipped: ['delivered'],
  };

  function buildUrl(next: Record<string, string | number | undefined>) {
    const sp = new URLSearchParams();
    const st = next.status !== undefined ? String(next.status) : statusFilter;
    const search = next.q !== undefined ? String(next.q) : q;
    const pg = next.page !== undefined ? Number(next.page) : page;
    if (st && st !== 'all') sp.set('status', st);
    if (search) sp.set('q', search);
    if (pg > 1) sp.set('page', String(pg));
    const qs = sp.toString();
    return qs ? `/admin/orders?${qs}` : '/admin/orders';
  }

  return (
    <>
      <div className="console-hero">
        <div>
          <p className="eyebrow">FULFILLMENT QUEUE</p>
          <h1>Orders</h1>
          <p>
            Showing {totalCount.toLocaleString()} matching orders · Page {page} of {totalPages}
          </p>
        </div>
      </div>

      {params.error && (
        <p className="alert" role="alert">
          Order update rejected.
        </p>
      )}
      {params.message && (
        <p className="notice" role="status">
          {params.message}
        </p>
      )}

      <nav className="tabs-bar" aria-label="Filter by order status">
        {STATUSES.map((st) => (
          <Link
            key={st}
            href={buildUrl({ status: st, page: 1 })}
            className={statusFilter === st ? 'is-active' : ''}
          >
            {st === 'all' ? 'All orders' : st}
          </Link>
        ))}
      </nav>

      <form className="filter-bar" action="/admin/orders" method="get">
        {statusFilter !== 'all' && <input type="hidden" name="status" value={statusFilter} />}
        <input
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Search order # or recipient…"
          aria-label="Search orders"
        />
        <button className="btn btn-sm" type="submit">
          Search
        </button>
        {(q || statusFilter !== 'all') && (
          <Link className="btn btn-sm btn-ghost" href="/admin/orders">
            Reset
          </Link>
        )}
      </form>

      {error ? (
        <p className="alert">Unable to load orders.</p>
      ) : !data?.length ? (
        <div className="empty-state">
          <h2>No orders match this filter</h2>
          <p>Try switching status tabs or clearing your search query.</p>
        </div>
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Recipient</th>
                  <th>Date</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Order Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.order_number}</strong>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {order.payment_method}
                      </div>
                    </td>
                    <td>{order.recipient || '—'}</td>
                    <td>{new Date(order.created_at).toLocaleDateString('en-PH')}</td>
                    <td>
                      <strong>{formatPHP(Number(order.total))}</strong>
                    </td>
                    <td>
                      <span className={`pill pill-${order.payment_status}`}>
                        {order.payment_status}
                      </span>
                    </td>
                    <td>
                      <span className={`pill pill-${order.order_status}`}>{order.order_status}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {order.payment_status === 'pending' &&
                          order.order_status !== 'cancelled' && (
                            <form action={confirmPayment}>
                              <input type="hidden" name="id" value={order.id} />
                              <button className="btn btn-sm" type="submit">
                                Confirm pay
                              </button>
                            </form>
                          )}
                        {!!transitions[order.order_status]?.length && (
                          <form
                            action={advanceOrder}
                            style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}
                          >
                            <input type="hidden" name="id" value={order.id} />
                            {transitions[order.order_status].map((next) => (
                              <button
                                className="btn btn-sm btn-ghost"
                                key={next}
                                name="next"
                                value={next}
                                type="submit"
                              >
                                {next}
                              </button>
                            ))}
                          </form>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination">
            <span>
              Page {page} of {totalPages} ({totalCount.toLocaleString()} total)
            </span>
            <div className="pagination-btns">
              {page > 1 && (
                <Link className="btn btn-sm btn-ghost" href={buildUrl({ page: page - 1 })}>
                  ← Previous
                </Link>
              )}
              {page < totalPages && (
                <Link className="btn btn-sm btn-ghost" href={buildUrl({ page: page + 1 })}>
                  Next →
                </Link>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
