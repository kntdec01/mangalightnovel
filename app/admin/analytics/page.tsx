import { createClient } from '@/lib/supabase/server';
import { formatPHP } from '@/lib/commerce';

export const dynamic = 'force-dynamic';

export default async function Analytics({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sb = await createClient();
  const p = await searchParams;
  const grain = ['year', 'quarter', 'month', 'day'].includes(p.grain ?? '') ? p.grain! : 'month';
  const yearFilter = /^20\d\d$/.test(p.year ?? '') ? p.year! : '';

  let ordersQuery = sb
    .from('orders')
    .select('id,order_number,total,payment_status,order_status,created_at,order_items(product_id,title_snapshot,quantity,unit_price,unit_cost,edition)')
    .neq('order_status', 'cancelled')
    .order('created_at', { ascending: true });

  if (yearFilter) {
    ordersQuery = ordersQuery
      .gte('created_at', `${yearFilter}-01-01T00:00:00Z`)
      .lte('created_at', `${yearFilter}-12-31T23:59:59Z`);
  }

  const [{ data: orders, error: ordersError }, { data: products }, { data: expenses }, { data: refunds }] = await Promise.all([
    ordersQuery,
    sb.from('products').select('id,title,format,stock,status').order('title'),
    sb.from('operating_expenses').select('amount,expense_date,category'),
    sb.from('refunds').select('amount,status').eq('status', 'completed'),
  ]);

  const productMeta = new Map((products ?? []).map((pr) => [pr.id, pr]));
  const paidOrders = (orders ?? []).filter((o) => o.payment_status === 'paid');

  let totalUnits = 0;
  let grossRevenue = 0;
  let totalCost = 0;
  const byPeriod = new Map<string, { revenue: number; units: number; profit: number }>();
  const byFormat = new Map<string, { revenue: number; units: number }>();
  const byProduct = new Map<string, { title: string; units: number; revenue: number }>();

  const formatPeriod = (iso: string) => {
    const d = iso.slice(0, 10);
    if (grain === 'year') return d.slice(0, 4);
    if (grain === 'quarter') return `${d.slice(0, 4)} Q${Math.ceil(Number(d.slice(5, 7)) / 3)}`;
    if (grain === 'month') return d.slice(0, 7);
    return d;
  };

  for (const order of paidOrders) {
    const periodKey = formatPeriod(order.created_at);
    const items = Array.isArray(order.order_items) ? order.order_items : [];
    for (const item of items) {
      const units = Number(item.quantity);
      const rev = Number(item.unit_price) * units;
      const cost = Number(item.unit_cost) * units;
      const meta = productMeta.get(item.product_id);
      const fmt = meta?.format ?? item.edition ?? 'Other';
      const title = meta?.title ?? item.title_snapshot ?? `Product #${item.product_id}`;

      totalUnits += units;
      grossRevenue += rev;
      totalCost += cost;

      const periodAgg = byPeriod.get(periodKey) ?? { revenue: 0, units: 0, profit: 0 };
      periodAgg.revenue += rev;
      periodAgg.units += units;
      periodAgg.profit += rev - cost;
      byPeriod.set(periodKey, periodAgg);

      const fmtAgg = byFormat.get(fmt) ?? { revenue: 0, units: 0 };
      fmtAgg.revenue += rev;
      fmtAgg.units += units;
      byFormat.set(fmt, fmtAgg);

      const prodKey = String(item.product_id);
      const prodAgg = byProduct.get(prodKey) ?? { title, units: 0, revenue: 0 };
      prodAgg.units += units;
      prodAgg.revenue += rev;
      byProduct.set(prodKey, prodAgg);
    }
  }

  const totalExpenses = (expenses ?? []).reduce((sum, e) => sum + Number(e.amount), 0);
  const totalRefunds = (refunds ?? []).reduce((sum, r) => sum + Number(r.amount), 0);
  const netProfit = grossRevenue - totalCost - totalExpenses - totalRefunds;
  const periods = [...byPeriod.entries()].sort(([a], [b]) => a.localeCompare(b));
  const peakPeriodRevenue = Math.max(1, ...periods.map(([, v]) => v.revenue));
  const topProducts = [...byProduct.values()].sort((a, b) => b.units - a.units).slice(0, 8);
  const peakUnits = Math.max(1, ...topProducts.map((x) => x.units));
  const pendingOrders = (orders ?? []).filter((o) => o.payment_status !== 'paid');

  return (
    <section className="bi-dashboard">
      <div className="admin-welcome">
        <small>MERCHANDISE DEPARTMENT</small>
        <h1>BI &amp; Analytics</h1>
        <p>Live store revenue, unit volume, and inventory metrics from Supabase.</p>
      </div>

      <form className="catalog-toolbar" method="get">
        <label>Year
          <input name="year" defaultValue={yearFilter} placeholder="All (e.g. 2026)" maxLength={4} />
        </label>
        <label>Time grain
          <select name="grain" defaultValue={grain}>
            <option value="year">year</option>
            <option value="quarter">quarter</option>
            <option value="month">month</option>
            <option value="day">day</option>
          </select>
        </label>
        <button className="button" type="submit">Apply filters</button>
      </form>

      {ordersError ? (
        <p className="alert" role="alert">Unable to load analytics data.</p>
      ) : (
        <>
          <h3>Live financial summary (paid orders)</h3>
          <div className="admin-kpis">
            <div className="admin-kpi"><small>Paid orders</small><strong>{paidOrders.length}</strong></div>
            <div className="admin-kpi"><small>Pending / COD orders</small><strong>{pendingOrders.length}</strong></div>
            <div className="admin-kpi"><small>Units sold</small><strong>{totalUnits.toLocaleString()}</strong></div>
            <div className="admin-kpi"><small>Gross revenue</small><strong>{formatPHP(grossRevenue)}</strong></div>
            <div className="admin-kpi"><small>Acquisition costs</small><strong>{formatPHP(totalCost)}</strong></div>
            <div className="admin-kpi"><small>Net operating profit</small><strong>{formatPHP(netProfit)}</strong></div>
          </div>

          <div className="bi-chart-grid">
            <section className="admin-panel">
              <h3>Revenue by {grain}</h3>
              {periods.length ? periods.map(([period, val]) => (
                <div className="bi-bar-row" key={period}>
                  <span>{period}</span>
                  <div className="bi-bar-track">
                    <div style={{ width: `${Math.max(0, (val.revenue / peakPeriodRevenue) * 100)}%` }} />
                  </div>
                  <strong>{formatPHP(val.revenue)}</strong>
                </div>
              )) : <p>No paid orders recorded for this period yet.</p>}
            </section>

            <section className="admin-panel">
              <h3>Best sellers (units)</h3>
              {topProducts.length ? topProducts.map((item) => (
                <div key={item.title}>
                  <small>{item.title} · {item.units.toLocaleString()} units ({formatPHP(item.revenue)})</small>
                  <div className="bi-bar-track">
                    <div style={{ width: `${(item.units / peakUnits) * 100}%` }} />
                  </div>
                </div>
              )) : <p>No completed item sales recorded yet.</p>}
            </section>

            <section className="admin-panel">
              <h3>Sales by format</h3>
              {[...byFormat.entries()].length ? [...byFormat.entries()].map(([fmt, val]) => (
                <div key={fmt}>
                  <small>{fmt} · {val.units} units · {formatPHP(val.revenue)}</small>
                  <div className="bi-bar-track">
                    <div style={{ width: `${(val.revenue / Math.max(1, grossRevenue)) * 100}%` }} />
                  </div>
                </div>
              )) : <p>No format breakdown available yet.</p>}
            </section>

            <section className="admin-panel">
              <h3>Current inventory · live stock</h3>
              {products?.length ? products.map((x) => (
                <div key={x.id}>
                  <small>{x.title} ({x.status}) · {x.stock} units</small>
                  <div className="bi-bar-track">
                    <div
                      style={{
                        width: `${(x.stock / Math.max(1, ...products.map((pr) => pr.stock))) * 100}%`,
                        background: x.stock <= 5 ? '#985039' : undefined,
                      }}
                    />
                  </div>
                </div>
              )) : <p>No products in catalog yet.</p>}
            </section>
          </div>
        </>
      )}
    </section>
  );
}
