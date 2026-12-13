import { createProduct, updateProduct } from './actions';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function Products({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const sb = await createClient();
  const [{ data, error }, params] = await Promise.all([
    sb.from('products').select('id,title,format,genre,price,digital_price,stock,status').order('title'),
    searchParams,
  ]);

  return (
    <section className="checkout-panel">
      <h1>Product inventory</h1>
      {params.error && <p className="alert" role="alert">Unable to save product. Check all fields and try again.</p>}
      {params.message && <p className="notice" role="status">{params.message}</p>}

      <details className="admin-panel">
        <summary>Add new product</summary>
        <form action={createProduct} className="auth-form">
          <label>Title<input name="title" required minLength={2} maxLength={160} /></label>
          <label>Format
            <select name="format" defaultValue="Manga">
              <option value="Manga">Manga</option>
              <option value="Light Novel">Light Novel</option>
              <option value="Merchandise">Merchandise</option>
            </select>
          </label>
          <label>Genre<input name="genre" maxLength={100} placeholder="Action, Fantasy, Slice of Life" /></label>
          <label>Physical price (₱)<input type="number" name="price" min="0" step="0.01" defaultValue="0" required /></label>
          <label>Digital price (₱, 0 = physical only)<input type="number" name="digital_price" min="0" step="0.01" defaultValue="0" /></label>
          <label>Acquisition cost (₱)<input type="number" name="acquisition_cost" min="0" step="0.01" defaultValue="0" /></label>
          <label>Opening stock<input type="number" name="stock" min="0" defaultValue="10" required /></label>
          <label>Status
            <select name="status" defaultValue="active">
              <option value="active">active</option>
              <option value="draft">draft</option>
              <option value="archived">archived</option>
            </select>
          </label>
          <label>Cover image (optional)<input type="file" name="cover" accept="image/jpeg,image/png,image/webp" /></label>
          <button className="button" type="submit">Create product</button>
        </form>
      </details>

      {error ? (
        <p>Unable to load products.</p>
      ) : !data?.length ? (
        <p>No products in the catalog yet. Add your first product above.</p>
      ) : (
        data.map((p) => (
          <article className="admin-panel" key={p.id}>
            <strong>{p.title}</strong> <span className="muted">({p.format})</span>
            <form className="catalog-toolbar" action={updateProduct}>
              <input type="hidden" name="id" value={p.id} />
              <label>Price ₱<input type="number" name="price" min="0" step="0.01" defaultValue={p.price} required /></label>
              <label>Digital ₱<input type="number" name="digital_price" min="0" step="0.01" defaultValue={p.digital_price} /></label>
              <label>Stock<input type="number" name="stock" min="0" defaultValue={p.stock} required /></label>
              <label>Status
                <select name="status" defaultValue={p.status}>
                  <option value="active">active</option>
                  <option value="draft">draft</option>
                  <option value="archived">archived</option>
                </select>
              </label>
              <button className="button">Save</button>
            </form>
          </article>
        ))
      )}
    </section>
  );
}
