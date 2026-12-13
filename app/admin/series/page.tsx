import { createClient } from '@/lib/supabase/server';
import { reviewChapterAction, reviewSeriesAction } from './actions';

export const dynamic = 'force-dynamic';

export default async function AdminSeriesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const supabase = await createClient();
  const [params, { data: seriesList }, { data: mangaChapters }, { data: novelChapters }] = await Promise.all([
    searchParams,
    supabase
      .from('manga_series')
      .select('id,title,slug,series_type,publication_status,review_note,created_at')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('chapters')
      .select('id,series_id,chapter_number,title,status,access_type,manga_series(title)')
      .in('status', ['pending', 'draft', 'rejected'])
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('novel_chapters')
      .select('id,series_id,chapter_number,title,status,access_type,manga_series(title)')
      .in('status', ['pending', 'draft', 'rejected'])
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  return (
    <section className="checkout-panel">
      <h1>Series &amp; chapter moderation</h1>
      <p>Review creator submissions before publishing them to readers.</p>
      {params.error && <p className="alert" role="alert">Moderation action failed. Try again.</p>}
      {params.message && <p className="notice" role="status">{params.message}</p>}

      <h2>Series submissions</h2>
      {!seriesList?.length ? (
        <p>No series found yet.</p>
      ) : (
        seriesList.map((series) => (
          <article className="admin-panel" key={series.id}>
            <strong>{series.title}</strong> <span className="pill">{series.publication_status}</span>
            <p className="muted">{series.series_type === 'light_novel' ? 'Light Novel' : 'Manga'} · /{series.slug}</p>
            <form action={reviewSeriesAction} className="catalog-toolbar">
              <input type="hidden" name="id" value={series.id} />
              <input name="review_note" placeholder="Optional review note" defaultValue={series.review_note ?? ''} maxLength={2000} />
              {series.publication_status !== 'published' && (
                <button className="button" type="submit" name="decision" value="published">Publish</button>
              )}
              {series.publication_status === 'published' ? (
                <button className="button button-ghost" type="submit" name="decision" value="unpublished">Unpublish</button>
              ) : (
                <button className="button button-ghost" type="submit" name="decision" value="rejected">Reject</button>
              )}
            </form>
          </article>
        ))
      )}

      <h2>Chapters awaiting publish</h2>
      {!(mangaChapters?.length || novelChapters?.length) ? (
        <p>No draft or pending chapters.</p>
      ) : (
        <>
          {(mangaChapters ?? []).map((ch: any) => {
            const parent = Array.isArray(ch.manga_series) ? ch.manga_series[0] : ch.manga_series;
            return (
              <article className="admin-panel" key={`m-${ch.id}`}>
                <strong>{parent?.title ?? `Series #${ch.series_id}`} — Chapter {ch.chapter_number}{ch.title ? `: ${ch.title}` : ''}</strong>{' '}
                <span className="pill">{ch.status}</span> <span className="muted">Manga · {ch.access_type}</span>
                <form action={reviewChapterAction} className="catalog-toolbar">
                  <input type="hidden" name="kind" value="manga" />
                  <input type="hidden" name="id" value={ch.id} />
                  <input name="review_note" placeholder="Optional feedback" maxLength={2000} />
                  <button className="button" type="submit" name="decision" value="published">Publish</button>
                  <button className="button button-ghost" type="submit" name="decision" value="rejected">Reject</button>
                </form>
              </article>
            );
          })}
          {(novelChapters ?? []).map((ch: any) => {
            const parent = Array.isArray(ch.manga_series) ? ch.manga_series[0] : ch.manga_series;
            return (
              <article className="admin-panel" key={`n-${ch.id}`}>
                <strong>{parent?.title ?? `Series #${ch.series_id}`} — Chapter {ch.chapter_number}{ch.title ? `: ${ch.title}` : ''}</strong>{' '}
                <span className="pill">{ch.status}</span> <span className="muted">Light Novel · {ch.access_type}</span>
                <form action={reviewChapterAction} className="catalog-toolbar">
                  <input type="hidden" name="kind" value="light_novel" />
                  <input type="hidden" name="id" value={ch.id} />
                  <input name="review_note" placeholder="Optional feedback" maxLength={2000} />
                  <button className="button" type="submit" name="decision" value="published">Publish</button>
                  <button className="button button-ghost" type="submit" name="decision" value="rejected">Reject</button>
                </form>
              </article>
            );
          })}
        </>
      )}
    </section>
  );
}
