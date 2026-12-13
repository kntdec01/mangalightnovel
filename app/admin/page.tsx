import Link from 'next/link';
import { AlertTriangle, BarChart3, BookOpen, Package, ShoppingBag, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { formatPHP } from '@/lib/commerce';

export const dynamic = 'force-dynamic';

export default async function Admin() {
  const sb = await createClient();
  const [
    products,
    recentOrders,
    { count: ordersCount },
    { count: publishedSeriesCount },
    { count: pendingAppsCount },
    { count: pendingSeriesCount },
  ] = await Promise.all([
    sb.from('products').select('id,title,stock,status').order('stock', { ascending: true }),
    sb
      .from('orders')
      .select('id,order_number,total,order_status,payment_status,created_at')
      .order('created_at', { ascending: false })
      .limit(8),
    sb.from('orders').select('id', { count: 'exact', head: true }),
    sb
      .from('manga_series')
      .select('id', { count: 'exact', head: true })
      .eq('publication_status', 'published'),
    sb
      .from('author_applications')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
    sb
      .from('manga_series')
      .select('id', { count: 'exact', head: true })
      .eq('publication_status', 'pending'),
  ]);

  const low = (products.data ?? []).filter((p) => p.status === 'active' && p.stock <= 5);

  return (
    <>
      <div className="console-hero">
        <div>
          <p className="eyebrow">OPERATIONS CENTER</p>
          <h1>Store Overview</h1>
          <p>Monitor catalog inventory, fulfillment queue, creator reviews, and store sales.</p>
        </div>
        <Link className="btn btn-sm" href="/admin/analytics">
          <BarChart3 className="ico-sm" /> Open BI &amp; Analytics
        </Link>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-card-top">
            <span>Catalog products</span>
            <Package className="ico-sm" />
          </div>
          <strong>{products.error ? '—' : (products.data?.length ?? 0)}</strong>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-top">
            <span>Total orders</span>
            <ShoppingBag className="ico-sm" />
          </div>
          <strong>{(ordersCount ?? 0).toLocaleString()}</strong>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-top">
            <span>Published series</span>
            <BookOpen className="ico-sm" />
          </div>
          <strong>{(publishedSeriesCount ?? 0).toLocaleString()}</strong>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-top">
            <span>Pending reviews</span>
            <Users className="ico-sm" />
          </div>
          <strong>{((pendingAppsCount ?? 0) + (pendingSeriesCount ?? 0)).toLocaleString()}</strong>
        </div>
      </div>

      <div className="panel-grid-2">
        <section className="panel">
          <div className="panel-head">
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <AlertTriangle className="ico-sm" /> Low stock alerts (≤ 5)
            </h2>
            <Link className="section-link" href="/admin/products">
              Manage →
            </Link>
          </div>
          {products.error ? (
            <p className="alert">Inventory unavailable.</p>
          ) : low.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {low.slice(0, 6).map((p) => (
                    <tr key={p.id}>
                      <td>{p.title}</td>
                      <td>
                        <span className="pill pill-rejected">{p.stock} left</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              All active products are above the low-stock threshold.
            </p>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Recent orders</h2>
            <Link className="section-link" href="/admin/orders">
              View all →
            </Link>
          </div>
          {recentOrders.error ? (
            <p className="alert">Orders unavailable.</p>
          ) : recentOrders.data?.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Status</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.data.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <strong>{o.order_number}</strong>
                      </td>
                      <td>
                        <span className={`pill pill-${o.order_status}`}>{o.order_status}</span>
                      </td>
                      <td>{formatPHP(Number(o.total))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              No orders recorded yet.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
