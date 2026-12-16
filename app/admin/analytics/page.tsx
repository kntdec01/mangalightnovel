import Link from 'next/link';
import {
  BarChart3,
  Clock,
  Layers,
  PackageCheck,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { formatPHP } from '@/lib/commerce';

export const dynamic = 'force-dynamic';

type OrderRow = {
  id: number;
  order_number: string;
  total: number | string;
  payment_status: string;
  order_status: string;
  created_at: string;
  order_items: {
    product_id: number;
    title_snapshot: string;
    quantity: number;
    unit_price: number | string;
    unit_cost: number | string;
    edition: string;
  }[];
};

async function fetchAllAnalyticsOrders(sb: Awaited<ReturnType<typeof createClient>>, start: string, end: string) {
  const PAGE = 1000;
  const rows: OrderRow[] = [];
  for (let batch = 0; batch < 50; batch++) {
    const from = batch * PAGE;
    let q = sb
      .from('orders')
      .select(
        'id,order_number,total,payment_status,order_status,created_at,order_items(product_id,title_snapshot,quantity,unit_price,unit_cost,edition)',
      )
      .neq('order_status', 'cancelled')
      .order('created_at', { ascending: true }).order('id', { ascending: true })
      .range(from, from + PAGE - 1);

    if (start) q = q.gte('created_at', `${start}T00:00:00Z`).lt('created_at', `${end}T00:00:00Z`);

    const { data, error } = await q;
    if (error) return { rows: [] as OrderRow[], error };
    if (!data?.length) break;
    rows.push(...(data as OrderRow[]));
    if (data.length < PAGE) break;
  }
  return { rows, error: null };
}

function compactPHP(val: number) {
  if (val >= 1_000_000) return `₱${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `₱${Math.round(val / 1_000)}k`;
  return `₱${Math.round(val)}`;
}

export default async function Analytics({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sb = await createClient();
  const p = await searchParams;
  const grain = ['year', 'quarter', 'month', 'day'].includes(p.grain ?? '') ? p.grain! : 'month';
  const yearFilter = /^20\d\d$/.test(p.year ?? '') ? p.year! : '';

  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const monthFilter = yearFilter && /^(0[1-9]|1[0-2])$/.test(p.month ?? '') ? p.month! : '';
  const start = yearFilter ? `${yearFilter}-${monthFilter || '01'}-01` : '';
  const end = yearFilter ? new Date(Date.UTC(Number(yearFilter), monthFilter ? Number(monthFilter) : 12, 1)).toISOString().slice(0,10) : '';
  let expQuery = sb.from('operating_expenses').select('amount,expense_date,category').limit(5000);
  if (start) expQuery = expQuery.gte('expense_date', start).lt('expense_date', end);

  let refQuery = sb.from('refunds').select('amount,status,created_at').eq('status', 'completed').limit(5000);
  if (start) refQuery = refQuery.gte('created_at', `${start}T00:00:00Z`).lt('created_at', `${end}T00:00:00Z`);

  const [{ rows: orders, error: ordersError }, { data: products }, { data: expenses }, { data: refunds }] =
    await Promise.all([
      fetchAllAnalyticsOrders(sb, start, end),
      sb.from('products').select('id,title,format,stock,status').order('title'),
      expQuery,
      refQuery,
    ]);

  const productMeta = new Map((products ?? []).map((pr) => [pr.id, pr]));
  const paidOrders = orders.filter((o) => o.payment_status === 'paid');
  const pendingOrders = orders.filter((o) => o.payment_status !== 'paid');

  let totalUnits = 0;
  let grossRevenue = 0;
  let totalCost = 0;
  const byPeriod = new Map<string, { revenue: number; units: number; profit: number; orders: number }>();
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
    const bucket = byPeriod.get(periodKey) ?? { revenue: 0, units: 0, profit: 0, orders: 0 };
    bucket.orders += 1;
    byPeriod.set(periodKey, bucket);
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

      const periodAgg = byPeriod.get(periodKey) ?? { revenue: 0, units: 0, profit: 0, orders: 0 };
      periodAgg.revenue += rev;
      periodAgg.units += units;
      periodAgg.profit += rev - cost;
      byPeriod.set(periodKey, periodAgg);

      const fmtAgg = byFormat.get(fmt) ?? { revenue: 0, units: 0 };
      fmtAgg.revenue += rev;
      fmtAgg.units += units;
      byFormat.set(fmt, fmtAgg);

      const prodKey = item.product_id == null ? `historical:${title}` : String(item.product_id);
      const prodAgg = byProduct.get(prodKey) ?? { title, units: 0, revenue: 0 };
      prodAgg.units += units;
      prodAgg.revenue += rev;
      byProduct.set(prodKey, prodAgg);
    }
  }

  const totalExpenses = (expenses ?? []).reduce((sum, e) => sum + Number(e.amount), 0);
  const totalRefunds = (refunds ?? []).reduce((sum, r) => sum + Number(r.amount), 0);
  const netProfit = grossRevenue - totalCost - totalExpenses - totalRefunds;

  const allPeriods = [...byPeriod.entries()].sort(([a], [b]) => a.localeCompare(b));
  const chartPeriods = grain === 'day' && allPeriods.length > 35 ? allPeriods.slice(-35) : allPeriods;
  const peakPeriodRevenue = Math.max(0, ...chartPeriods.map(([, v]) => v.revenue));

  const topProducts = [...byProduct.values()].sort((a, b) => b.units - a.units).slice(0, 8);
  const topRevenue = [...byProduct.values()].sort((a,b) => b.revenue - a.revenue || b.units - a.units).slice(0,8);
  const peakRevenue = Math.max(1, ...topRevenue.map(x => x.revenue));
  const peakUnits = Math.max(1, ...topProducts.map((x) => x.units));
  const formatsSorted = [...byFormat.entries()].sort(([, a], [, b]) => b.revenue - a.revenue);
  const maxStock = Math.max(1, ...(products ?? []).map((pr) => pr.stock));

  // SVG Chart dimensions
  const svgW = 760;
  const svgH = 240;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const barStep = chartPeriods.length ? plotW / chartPeriods.length : plotW;
  const barW = Math.max(4, Math.min(34, barStep * 0.68));
  const tickEvery = Math.max(1, Math.ceil(chartPeriods.length / 8));

  return (
    <>
      <div className="console-hero">
        <div>
          <p className="eyebrow">BUSINESS INTELLIGENCE</p>
          <h1>Revenue &amp; Catalog Analytics</h1>
          <p>
            Live aggregation across {orders.length.toLocaleString()} non-cancelled orders
            {yearFilter ? ` in ${monthFilter ? months[Number(monthFilter)-1] + ' ' : ''}${yearFilter}` : ' (all time)'}.
          </p>
        </div>
      </div>

      <form className="filter-bar" method="get" action="/admin/analytics">
        <label>
          Year filter
          <input name="year" defaultValue={yearFilter} placeholder="All (e.g. 2025)" maxLength={4} style={{ width: 140 }} />
        </label>
        <label>
          Month filter (select year first)
          <select name="month" defaultValue={monthFilter} style={{ width: 160 }}>
            <option value="">All months</option>
            {months.map((name,i) => <option key={name} value={String(i+1).padStart(2,'0')}>{name}</option>)}
          </select>
        </label>
        <label>
          Time grain
          <select name="grain" defaultValue={grain} style={{ width: 140 }}>
            <option value="year">Year</option>
            <option value="quarter">Quarter</option>
            <option value="month">Month</option>
            <option value="day">Day</option>
          </select>
        </label>
        <button className="btn btn-sm" type="submit">
          Apply filters
        </button>
        {(yearFilter || grain !== 'month') && (
          <Link className="btn btn-sm btn-ghost" href="/admin/analytics">
            Reset
          </Link>
        )}
      </form>

      {p.month && !yearFilter && <p className="alert">Enter a year to filter by month.</p>}
      {ordersError ? (
        <p className="alert" role="alert">
          Unable to load analytics data.
        </p>
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-card-top">
                <span>Paid orders</span>
                <ShoppingBag className="ico-sm" />
              </div>
              <strong>{paidOrders.length.toLocaleString()}</strong>
            </div>
            <div className="kpi-card">
              <div className="kpi-card-top">
                <span>Pending / COD</span>
                <Clock className="ico-sm" />
              </div>
              <strong>{pendingOrders.length.toLocaleString()}</strong>
            </div>
            <div className="kpi-card">
              <div className="kpi-card-top">
                <span>Units sold</span>
                <PackageCheck className="ico-sm" />
              </div>
              <strong>{totalUnits.toLocaleString()}</strong>
            </div>
            <div className="kpi-card">
              <div className="kpi-card-top">
                <span>Gross revenue</span>
                <TrendingUp className="ico-sm" />
              </div>
              <strong>{formatPHP(grossRevenue)}</strong>
            </div>
            <div className="kpi-card">
              <div className="kpi-card-top">
                <span>COGS &amp; OpEx</span>
                <Receipt className="ico-sm" />
              </div>
              <strong>{formatPHP(totalCost + totalExpenses)}</strong>
            </div>
            <div className="kpi-card">
              <div className="kpi-card-top">
                <span>Net profit</span>
                <Wallet className="ico-sm" />
              </div>
              <strong>{formatPHP(netProfit)}</strong>
            </div>
          </div>

          <section className="panel" style={{ marginBottom: 20 }}>
            <div className="panel-head">
              <div>
                <h2>
                  <BarChart3 className="ico" style={{ verticalAlign: '-3px', marginRight: 8 }} />
                  Revenue trend by {grain}
                </h2>
                <p className="muted" style={{ margin: '2px 0 0', fontSize: 12.5 }}>
                  {chartPeriods.length} period buckets rendered (hover or focus bars for details; click a month to filter)
                  {grain === 'day' && allPeriods.length > 35 ? ' · showing latest 35 days' : ''}
                </p>
              </div>
              <span className="pill pill-paid">Peak {formatPHP(peakPeriodRevenue)}</span>
            </div>

            {!chartPeriods.length ? (
              <div className="empty-state">
                <p>No paid orders recorded for this period yet.</p>
              </div>
            ) : (
              <svg
                className="chart-svg"
                viewBox={`0 0 ${svgW} ${svgH}`}
                role="group"
                aria-label={`Paid order revenue grouped by ${grain}`}
              >
                <style>{'.revenue-tooltip{display:none}.revenue-bar:hover .revenue-tooltip,.revenue-bar:focus .revenue-tooltip{display:block}.revenue-bar:focus{outline:2px solid #a24c36}'}</style>
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const y = padT + plotH * (1 - frac);
                  return (
                    <g key={frac}>
                      <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#ebe3d6" strokeWidth="1" />
                      <text
                        x={padL - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10"
                        fill="#786b61"
                      >
                        {compactPHP(peakPeriodRevenue * frac)}
                      </text>
                    </g>
                  );
                })}

                {chartPeriods.map(([label, val], idx) => {
                  const h = Math.max(2, (val.revenue / Math.max(1, peakPeriodRevenue)) * plotH);
                  const x = padL + idx * barStep + (barStep - barW) / 2;
                  const y = padT + plotH - h;
                  const showTick = idx % tickEvery === 0 || idx === chartPeriods.length - 1;
                  const detail = `${label}: ${formatPHP(val.revenue)} · ${val.orders.toLocaleString()} paid orders · ${val.units.toLocaleString()} units sold`;
                  const href = grain === 'month' ? `/admin/analytics?year=${label.slice(0,4)}&month=${label.slice(5,7)}&grain=day` : undefined;
                  return (
                    <g key={label}>
                      <a href={href} tabIndex={0} aria-label={detail + (href ? ' — view month' : '')} className="revenue-bar" style={{cursor:href?'pointer':'default'}}>
                      <title>{detail}</title>
                      <rect x={padL + idx * barStep} y={padT} width={barStep} height={plotH} fill="transparent" />
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={h}
                        rx={Math.min(4, barW / 3)}
                        fill={idx === chartPeriods.length - 1 ? '#a24c36' : '#596d51'}
                        opacity={0.9}
                      >
                      </rect>
                      <g className="revenue-tooltip" pointerEvents="none" transform={`translate(${Math.max(4,Math.min(svgW-224,x+barW/2-110))},${Math.max(2,y-76)})`}>
                        <rect width="220" height="70" rx="7" fill="#342d28" />
                        <text x="10" y="15" fill="white" fontSize="11" fontWeight="bold">{label}</text>
                        <text x="10" y="30" fill="white" fontSize="11">Revenue: {formatPHP(val.revenue)}</text>
                        <text x="10" y="45" fill="white" fontSize="11">Paid orders: {val.orders.toLocaleString()}</text>
                        <text x="10" y="60" fill="white" fontSize="11">Units sold: {val.units.toLocaleString()}</text>
                      </g>
                      </a>
                      {showTick && (
                        <text
                          x={x + barW / 2}
                          y={svgH - 10}
                          textAnchor="middle"
                          fontSize="10"
                          fill="#63554c"
                        >
                          {label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            )}
          </section>

          <div className="panel-grid-2">
            <section className="panel">
              <div className="panel-head">
                <h3>Best sellers (units)</h3>
                <span className="pill">Top {topProducts.length}</span>
              </div>
              {topProducts.length ? (
                topProducts.map((item, index) => (
                  <div className="bar-row" key={index}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={item.title}>
                      {item.title}
                    </span>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{
                          width: `${(item.units / peakUnits) * 100}%`,
                          background: 'var(--lx-accent)',
                        }}
                      />
                    </div>
                    <strong style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                      {item.units.toLocaleString()} · {compactPHP(item.revenue)}
                    </strong>
                  </div>
                ))
              ) : (
                <p className="muted">No completed item sales recorded yet.</p>
              )}
            </section>

            <section className="panel">
              <div className="panel-head">
                <h3>Sales by format</h3>
                <Layers className="ico-sm muted" />
              </div>
              {formatsSorted.length ? (
                formatsSorted.map(([fmt, val]) => {
                  const pct = Math.round((val.revenue / Math.max(1, grossRevenue)) * 100);
                  return (
                    <div className="bar-row" key={fmt}>
                      <span>
                        <strong>{fmt}</strong> ({pct}%)
                      </span>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{ width: `${(val.revenue / Math.max(1, grossRevenue)) * 100}%` }}
                        />
                      </div>
                      <strong style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                        {formatPHP(val.revenue)}
                      </strong>
                    </div>
                  );
                })
              ) : (
                <p className="muted">No format breakdown available yet.</p>
              )}
            </section>
          </div>

          <section className="panel" style={{ marginBottom: 20 }}>
            <div className="panel-head"><h3>Top sales (revenue)</h3><span className="pill">Top {topRevenue.length}</span></div>
            {topRevenue.length ? topRevenue.map((item,index) => (
              <div className="bar-row" key={index}>
                <span title={item.title} style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{index+1}. {item.title}</span>
                <div className="bar-track"><div className="bar-fill" style={{width: `${item.revenue / peakRevenue * 100}%`}} /></div>
                <strong style={{whiteSpace:'nowrap',fontSize:12.5}}>{formatPHP(item.revenue)} · {item.units.toLocaleString()} units</strong>
              </div>
            )) : <p className="muted">No paid sales in this period.</p>}
          </section>
          <section className="panel">
            <div className="panel-head">
              <h3>Current inventory · live stock ({products?.length ?? 0} titles)</h3>
              <Link className="section-link" href="/admin/products">
                Manage stock
              </Link>
            </div>
            {products?.length ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Format</th>
                      <th>Status</th>
                      <th>Stock level</th>
                      <th>Units</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((x) => (
                      <tr key={x.id}>
                        <td>
                          <strong>{x.title}</strong>
                        </td>
                        <td>{x.format}</td>
                        <td>
                          <span className={`pill pill-${x.status}`}>{x.status}</span>
                        </td>
                        <td style={{ minWidth: 160 }}>
                          <div className="bar-track">
                            <div
                              className="bar-fill"
                              style={{
                                width: `${(x.stock / maxStock) * 100}%`,
                                background: x.stock <= 5 ? 'var(--lx-accent)' : 'var(--lx-sage)',
                              }}
                            />
                          </div>
                        </td>
                        <td>
                          <span className={x.stock <= 5 ? 'pill pill-pending' : ''}>
                            {x.stock} units
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">No products in catalog yet.</p>
            )}
          </section>
        </>
      )}
    </>
  );
}
