import Link from 'next/link';
import { Plus } from 'lucide-react';
import { createProduct, updateProduct } from './actions';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const FORMATS = ['All', 'Manga', 'Light Novel', 'Merchandise'] as const;

export default async function Products({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string; q?: string; format?: string }>;
}) {
  const sb = await createClient();
  const params = await searchParams;
  const q = (params.q ?? '').trim().slice(0, 80);
  const format = FORMATS.includes((params.format ?? '') as (typeof FORMATS)[number])
    ? params.format!
    : 'All';

  let req = sb
    .from('products')
    .select('id,sku,title,format,genre,price,digital_price,stock,status')
    .order('title');
  if (format !== 'All') req = req.eq('format', format);
  if (q) req = req.ilike('title', `%${q.replace(/[%_]/g, '')}%`);

  const { data, error } = await req;

  return (
    <>
      <div className="console-hero">
        <div>
          <p className="eyebrow">INVENTORY &amp; PRICING</p>
          <h1>Product Catalog</h1>
          <p>{data?.length ?? 0} catalog items matching current filters.</p>
        </div>
      </div>

      {params.error && (
        <p className="alert" role="alert">
          Unable to save product. Check all fields and try again.
        </p>
      )}
      {params.message && (
        <p className="notice" role="status">
          {params.message}
        </p>
      )}

      <details className="panel" style={{ marginBottom: 18 }}>
        <summary
          style={{
            cursor: 'pointer',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Plus className="ico-sm" /> Add new product
        </summary>
        <form action={createProduct} className="auth-form" style={{ marginTop: 16 }}>
          <div className="panel-grid-2">
            <label>
              Title
              <input name="title" required minLength={2} maxLength={160} />
            </label>
            <label>
              Format
              <select name="format" defaultValue="Manga">
                <option value="Manga">Manga</option>
                <option value="Light Novel">Light Novel</option>
                <option value="Merchandise">Merchandise</option>
              </select>
            </label>
            <label>
              Genre
              <input name="genre" maxLength={100} placeholder="Action, Fantasy, Slice of Life" />
            </label>
            <label>
              Status
              <select name="status" defaultValue="active">
                <option value="active">active</option>
                <option value="draft">draft</option>
                <option value="archived">archived</option>
              </select>
            </label>
            <label>
              Physical price (₱)
              <input type="number" name="price" min="0" step="0.01" defaultValue="0" required />
            </label>
            <label>
              Digital price (₱, 0 = physical only)
              <input type="number" name="digital_price" min="0" step="0.01" defaultValue="0" />
            </label>
            <label>
              Acquisition cost (₱)
              <input type="number" name="acquisition_cost" min="0" step="0.01" defaultValue="0" />
            </label>
            <label>
              Opening stock
              <input type="number" name="stock" min="0" defaultValue="10" required />
            </label>
          </div>
          <label>
            Cover image (optional)
            <input type="file" name="cover" accept="image/jpeg,image/png,image/webp" />
          </label>
          <button className="btn" type="submit" style={{ justifySelf: 'start' }}>
            Create product
          </button>
        </form>
      </details>

      <nav className="tabs-bar" aria-label="Filter products by format">
        {FORMATS.map((fmt) => {
          const href =
            fmt === 'All'
              ? q
                ? `/admin/products?q=${encodeURIComponent(q)}`
                : '/admin/products'
              : `/admin/products?${new URLSearchParams({ format: fmt, ...(q ? { q } : {}) }).toString()}`;
          return (
            <Link key={fmt} href={href} className={format === fmt ? 'is-active' : ''}>
              {fmt}
            </Link>
          );
        })}
      </nav>

      <form className="filter-bar" action="/admin/products" method="get">
        {format !== 'All' && <input type="hidden" name="format" value={format} />}
        <input
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Search product title…"
          aria-label="Search products"
        />
        <button className="btn btn-sm" type="submit">
          Search
        </button>
        {(q || format !== 'All') && (
          <Link className="btn btn-sm btn-ghost" href="/admin/products">
            Reset
          </Link>
        )}
      </form>

      {error ? (
        <p className="alert">Unable to load products.</p>
      ) : !data?.length ? (
        <div className="empty-state">
          <h2>No products found</h2>
          <p>Add your first product above or adjust your search filter.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Format</th>
                <th>Print (₱)</th>
                <th>Digital (₱)</th>
                <th>Stock</th>
                <th>Status</th>
                <th>Save</th>
              </tr>
            </thead>
            <tbody>
              {data.map((p) => {
                const formId = `prod-form-${p.id}`;
                return (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.title}</strong>
                      <div className="muted" style={{ fontSize: 11.5 }}>
                        {p.sku || `#${p.id}`}
                      </div>
                      <form id={formId} action={updateProduct}>
                        <input type="hidden" name="id" value={p.id} />
                      </form>
                    </td>
                    <td>
                      <span className="pill">{p.format}</span>
                    </td>
                    <td>
                      <input
                        form={formId}
                        type="number"
                        name="price"
                        min="0"
                        step="0.01"
                        defaultValue={p.price}
                        required
                        style={{ width: 96, minHeight: 36, padding: '4px 8px' }}
                      />
                    </td>
                    <td>
                      <input
                        form={formId}
                        type="number"
                        name="digital_price"
                        min="0"
                        step="0.01"
                        defaultValue={p.digital_price}
                        style={{ width: 96, minHeight: 36, padding: '4px 8px' }}
                      />
                    </td>
                    <td>
                      <input
                        form={formId}
                        type="number"
                        name="stock"
                        min="0"
                        defaultValue={p.stock}
                        required
                        style={{ width: 82, minHeight: 36, padding: '4px 8px' }}
                      />
                    </td>
                    <td>
                      <select
                        form={formId}
                        name="status"
                        defaultValue={p.status}
                        style={{ width: 110, minHeight: 36, padding: '4px 8px' }}
                      >
                        <option value="active">active</option>
                        <option value="draft">draft</option>
                        <option value="archived">archived</option>
                      </select>
                    </td>
                    <td>
                      <button form={formId} className="btn btn-sm" type="submit">
                        Save
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
