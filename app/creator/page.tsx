import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth/roles';
import {
  applyAsCreator,
  createMangaChapter,
  createNovelChapter,
  createSeries,
  submitSeriesForReview,
} from './actions';

export const dynamic = 'force-dynamic';

export default async function CreatorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const params = await searchParams;
  const { supabase: sb, user, profile, role } = await getAuthContext();
  if (role === 'admin') redirect('/admin');
  if (!user) {
    return (
      <section className="card">
        <h1>Creator Studio</h1>
        <p>Log in to apply as a creator and manage your series.</p>
        <Link className="button" href="/login">Log in</Link>
      </section>
    );
  }

  const [{ data: apps }, { data: series }] = await Promise.all([
    sb
      .from('author_applications')
      .select('id,pen_name,status,review_note,created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1),
    role === 'author'
      ? sb
          .from('manga_series')
          .select('id,title,slug,series_type,publication_status,review_note')
          .eq('creator_id', user.id)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const app = apps?.[0];
  const approved = role === 'author';
  const mangaSeries = (series ?? []).filter((s) => s.series_type === 'manga');
  const novelSeries = (series ?? []).filter((s) => s.series_type === 'light_novel');

  return (
    <>
      <div className="page-head">
        <p className="eyebrow">CREATOR WORKSPACE</p>
        <h1>Creator Studio</h1>
        <p>Welcome, {profile?.display_name || user.email}. Manage your application and original stories.</p>
      </div>
      {params.error && <div className="alert" role="alert"><p>{params.error}</p></div>}
      {params.message && <div className="notice"><p>{params.message}</p></div>}

      {!approved && (
        <section className="card">
          <h2>Become a Loxada creator</h2>
          {app?.status === 'pending' ? (
            <p>Your application under the pen name <strong>{app.pen_name}</strong> is waiting for review.</p>
          ) : app?.status === 'approved' ? (
            <p>Your application was approved. Refresh the page or sign in again if your creator role has not updated.</p>
          ) : (
            <form action={applyAsCreator} className="auth-form">
              <label>Pen name<input name="pen_name" required minLength={2} maxLength={80} placeholder="Your author name" /></label>
              <label>Short biography<textarea name="biography" rows={4} maxLength={2000} placeholder="Tell readers a little about yourself." /></label>
              <label>Portfolio URL (optional)<input name="portfolio_url" type="url" placeholder="https://..." /></label>
              <button className="button" type="submit">Submit creator application</button>
            </form>
          )}
          {app?.review_note && <p className="admin-help">Review note: {app.review_note}</p>}
        </section>
      )}

      {approved && (
        <>
          <section className="card">
            <h2>Create a series</h2>
            <form action={createSeries} className="auth-form">
              <label>Series title<input name="title" required minLength={2} maxLength={140} placeholder="Enter your story title" /></label>
              <label>Type
                <select name="series_type" defaultValue="manga">
                  <option value="manga">Manga</option>
                  <option value="light_novel">Light Novel</option>
                </select>
              </label>
              <label>Genre<input name="genre" maxLength={100} placeholder="Action, Fantasy, Romance" /></label>
              <label>Synopsis<textarea name="synopsis" rows={4} maxLength={5000} placeholder="Introduce your story." /></label>
              <label>Cover image (optional)<input type="file" name="cover" accept="image/jpeg,image/png,image/webp" /></label>
              <button className="button" type="submit">Save as draft</button>
            </form>
          </section>

          {mangaSeries.length > 0 && (
            <section className="card">
              <h2>Add manga chapter</h2>
              <form action={createMangaChapter} className="auth-form">
                <label>Series
                  <select name="series_id" required>
                    {mangaSeries.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                  </select>
                </label>
                <label>Chapter number<input type="number" name="chapter_number" step="0.1" min="0" required /></label>
                <label>Chapter title<input name="title" maxLength={140} placeholder="Optional title" /></label>
                <label>Access
                  <select name="access_type" defaultValue="free">
                    <option value="free">Free</option>
                    <option value="paid">Paid</option>
                  </select>
                </label>
                <label>Page images (PNG/JPG/WebP, ordered by selection)<input type="file" name="pages" accept="image/jpeg,image/png,image/webp" multiple required /></label>
                <button className="button" type="submit">Upload &amp; submit chapter for review</button>
              </form>
            </section>
          )}

          {novelSeries.length > 0 && (
            <section className="card">
              <h2>Add light novel chapter</h2>
              <form action={createNovelChapter} className="auth-form">
                <label>Series
                  <select name="series_id" required>
                    {novelSeries.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                  </select>
                </label>
                <label>Chapter number<input type="number" name="chapter_number" step="0.1" min="0" required /></label>
                <label>Chapter title<input name="title" maxLength={140} placeholder="Optional title" /></label>
                <label>Access
                  <select name="access_type" defaultValue="free">
                    <option value="free">Free</option>
                    <option value="paid">Paid</option>
                  </select>
                </label>
                <label>Chapter content<textarea name="content" rows={10} required minLength={20} placeholder="Write or paste your chapter text..." /></label>
                <button className="button" type="submit">Submit chapter for review</button>
              </form>
            </section>
          )}

          <section className="card">
            <h2>Your series</h2>
            {series?.length ? (
              series.map((s) => (
                <article className="admin-panel" key={s.id}>
                  <strong>{s.title}</strong> — {s.series_type === 'light_novel' ? 'Light Novel' : 'Manga'} · <span className="pill">{s.publication_status}</span>
                  {s.review_note && <p className="admin-help">Review note: {s.review_note}</p>}
                  {(s.publication_status === 'draft' || s.publication_status === 'rejected') && (
                    <form action={submitSeriesForReview}>
                      <input type="hidden" name="series_id" value={s.id} />
                      <button className="button button-sm" type="submit">Submit for review</button>
                    </form>
                  )}
                  {s.publication_status === 'published' && (
                    <p><Link href={`/series/${s.slug}`}>View published series →</Link></p>
                  )}
                </article>
              ))
            ) : (
              <div className="empty-state">
                <p>You have not created a series yet.</p>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
