import Link from 'next/link';
import { BookCheck, BookOpen, Search } from 'lucide-react';
import BookCover from '@/components/ui/BookCover';
import { resolveCoverUrl } from '@/lib/commerce';
import { createClient } from '@/lib/supabase/server';
import { reviewChapterAction, reviewSeriesAction } from './actions';

export const dynamic = 'force-dynamic';

const STATUS_TABS = ['all', 'pending', 'published', 'draft', 'rejected', 'approved', 'unpublished'] as const;

export default async function AdminSeriesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string; status?: string; q?: string }>;
}) {
  const supabase = await createClient();
  const params = await searchParams;
  const statusFilter = STATUS_TABS.includes((params.status ?? '') as (typeof STATUS_TABS)[number])
    ? params.status!
    : 'all';
  const q = (params.q ?? '').trim().slice(0, 80);

  let seriesQuery = supabase
    .from('manga_series')
    .select('id,title,slug,series_type,genre,cover_path,publication_status,review_note,created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (statusFilter !== 'all') {
    seriesQuery = seriesQuery.eq('publication_status', statusFilter);
  }
  if (q) {
    seriesQuery = seriesQuery.ilike('title', `%${q.replace(/[%_]/g, '')}%`);
  }

  const [
    { data: statusRows },
    { data: seriesList },
    { data: mangaChapters },
    { data: novelChapters },
  ] = await Promise.all([
    supabase.from('manga_series').select('publication_status'),
    seriesQuery,
    supabase
      .from('chapters')
      .select('id,series_id,chapter_number,title,status,access_type,manga_series(title)')
      .in('status', ['pending', 'draft', 'rejected', 'approved', 'published'])
      .order('created_at', { ascending: false })
      .limit(60),
    supabase
      .from('novel_chapters')
      .select('id,series_id,chapter_number,title,status,access_type,manga_series(title)')
      .in('status', ['pending', 'draft', 'rejected', 'approved', 'published'])
      .order('created_at', { ascending: false })
      .limit(60),
  ]);

  const counts: Record<string, number> = {
    all: statusRows?.length ?? 0,
    pending: 0,
    published: 0,
    draft: 0,
    rejected: 0,
    approved: 0,
    unpublished: 0,
  };
  for (const row of statusRows ?? []) {
    if (row.publication_status && row.publication_status in counts) {
      counts[row.publication_status] += 1;
    }
  }

  const pendingChapters = [
    ...(mangaChapters ?? []).map((ch: any) => ({ ...ch, kind: 'manga' as const })),
    ...(novelChapters ?? []).map((ch: any) => ({ ...ch, kind: 'light_novel' as const })),
  ];

  function buildUrl(next: { status?: string; q?: string }) {
    const sp = new URLSearchParams();
    const st = next.status !== undefined ? next.status : statusFilter;
    const search = next.q !== undefined ? next.q : q;
    if (st && st !== 'all') sp.set('status', st);
    if (search) sp.set('q', search);
    const qs = sp.toString();
    return qs ? `/admin/series?${qs}` : '/admin/series';
  }

  return (
    <>
      <div className="console-hero">
        <div>
          <p className="eyebrow">EDITORIAL MODERATION</p>
          <h1>Series &amp; Chapter Review</h1>
          <p>
            {counts.all} series total · {counts.pending} pending review · {pendingChapters.length} chapters listed
          </p>
        </div>
      </div>

      {params.error && (
        <p className="alert" role="alert">
          {params.error}
        </p>
      )}
      {params.message && (
        <p className="notice" role="status">
          {params.message}
        </p>
      )}

      <nav className="tabs-bar" aria-label="Filter series by status">
        {STATUS_TABS.map((tab) => (
          <Link
            key={tab}
            href={buildUrl({ status: tab })}
            className={statusFilter === tab ? 'is-active' : ''}
          >
            <span style={{ textTransform: 'capitalize' }}>{tab}</span> ({counts[tab] ?? 0})
          </Link>
        ))}
      </nav>

      <form className="filter-bar" action="/admin/series" method="get">
        {statusFilter !== 'all' && <input type="hidden" name="status" value={statusFilter} />}
        <label style={{ minWidth: 260, flex: '1 1 260px' }}>
          Search series title
          <input name="q" defaultValue={q} placeholder="e.g. Crimson Blade" maxLength={80} />
        </label>
        <button className="btn btn-sm" type="submit">
          <Search className="ico-sm" /> Filter
        </button>
        {(q || statusFilter !== 'all') && (
          <Link className="btn btn-sm btn-ghost" href="/admin/series">
            Reset
          </Link>
        )}
      </form>

      <section className="panel" style={{ marginBottom: 22 }}>
        <div className="panel-head">
          <h2>
            <BookOpen className="ico" style={{ verticalAlign: '-3px', marginRight: 8 }} />
            Series catalog ({seriesList?.length ?? 0})
          </h2>
        </div>

        {!seriesList?.length ? (
          <div className="empty-state">
            <p>No series match your current status or search filter.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {seriesList.map((series) => {
              const coverUrl = resolveCoverUrl(supabase, series.cover_path);
              const kindLabel = series.series_type === 'light_novel' ? 'Light Novel' : 'Manga';
              return (
                <article
                  key={series.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '64px minmax(0, 1fr)',
                    gap: 16,
                    padding: 14,
                    borderRadius: 'var(--lx-radius-sm)',
                    border: '1px solid var(--lx-border)',
                    background: 'var(--lx-bg)',
                    alignItems: 'center',
                  }}
                >
                  <BookCover title={series.title} coverUrl={coverUrl} kicker={kindLabel} size="sm" />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                      <Link href={`/admin/series/${series.id}`}><strong style={{ fontSize: 15 }}>{series.title}</strong></Link>
                      <span className={`pill pill-${series.publication_status}`}>{series.publication_status}</span>
                      <span className="pill">{kindLabel}</span>
                      {series.genre && <span className="muted" style={{ fontSize: 12.5 }}>{series.genre}</span>}
                    </div>
                    <p className="muted" style={{ margin: '0 0 10px', fontSize: 12.5 }}>
                      /{series.slug} · Created {new Date(series.created_at).toLocaleDateString('en-PH')}
                    </p>
{series.publication_status === 'rejected' ? (
                      <button type="button" className="btn btn-sm btn-ghost" disabled style={{color:'#a33'}}>REJECTED</button>
                    ) : (
                    <form
                      action={reviewSeriesAction.bind(null, 'published')}
                      style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}
                    >
                      <input type="hidden" name="id" value={series.id} />
                      <input
                        name="review_note"
                        placeholder="Optional review note for creator"
                        defaultValue={series.review_note ?? ''}
                        maxLength={2000}
                        style={{ flex: '1 1 240px', minHeight: 36, padding: '6px 10px' }}
                      />
                      {series.publication_status !== 'published' && (
                        <button className="btn btn-sm" type="submit" formAction={reviewSeriesAction.bind(null, 'published')}>
                          Publish
                        </button>
                      )}
                      {series.publication_status === 'published' ? (
                        <button className="btn btn-sm btn-ghost" type="submit" formAction={reviewSeriesAction.bind(null, 'unpublished')}>
                          Unpublish
                        </button>
                      ) : (
                        <button className="btn btn-sm btn-ghost" type="submit" formAction={reviewSeriesAction.bind(null, 'rejected')}>
                          Reject
                        </button>
                      )}
                    </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>
            <BookCheck className="ico" style={{ verticalAlign: '-3px', marginRight: 8 }} />
            Chapter moderation ({pendingChapters.length})
          </h2>
        </div>

        {!pendingChapters.length ? (
          <div className="empty-state">
            <p>No chapters found.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Series &amp; Chapter</th>
                  <th>Format</th>
                  <th>Access</th>
                  <th>Status</th>
                  <th>Moderation decision</th>
                </tr>
              </thead>
              <tbody>
                {pendingChapters.map((ch) => {
                  const parent = Array.isArray(ch.manga_series) ? ch.manga_series[0] : ch.manga_series;
                  const label = parent?.title ?? `Series #${ch.series_id}`;
                  return (
                    <tr key={`${ch.kind}-${ch.id}`}>
                      <td>
                        <Link href={`/admin/series/${ch.series_id}?chapter=${ch.id}`}><strong>{label}</strong></Link>
                        <br />
                        <span className="muted">
                          Ch. {ch.chapter_number}
                          {ch.title ? ` · ${ch.title}` : ''}
                        </span>
                      </td>
                      <td>{ch.kind === 'light_novel' ? 'Light Novel' : 'Manga'}</td>
                      <td>
                        <span className={`pill pill-${ch.access_type === 'free' ? 'free' : 'accent'}`}>
                          {ch.access_type}
                        </span>
                      </td>
                      <td>
                        <span className={`pill pill-${ch.status}`}>{ch.status}</span>
                      </td>
                      <td>
{ch.status === 'rejected' ? (
                          <button type="button" className="btn btn-sm btn-ghost" disabled style={{color:'#a33'}}>REJECTED</button>
                        ) : (
                        <form
                          action={reviewChapterAction.bind(null, 'published')}
                          style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}
                        >
                          <input type="hidden" name="kind" value={ch.kind} />
                          <input type="hidden" name="id" value={ch.id} />
                          <input
                            name="review_note"
                            placeholder="Optional feedback"
                            maxLength={2000}
                            style={{ width: 180, minHeight: 34, padding: '4px 8px' }}
                          />
                          <button className="btn btn-sm" type="submit" formAction={reviewChapterAction.bind(null, 'published')}>
                            Publish
                          </button>
                          <button className="btn btn-sm btn-ghost" type="submit" formAction={reviewChapterAction.bind(null, 'rejected')}>
                            Reject
                          </button>
                        </form>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
