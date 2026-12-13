import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Bookmark, BookmarkCheck, BookOpen, Lock } from 'lucide-react';
import { getAuthContext } from '@/lib/auth/roles';
import { resolveCoverUrl } from '@/lib/commerce';
import BookCover from '@/components/ui/BookCover';
import { followSeries } from '../actions';

export const dynamic = 'force-dynamic';

export default async function SeriesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ message?: string; error?: string; sort?: string }>;
}) {
  const { slug } = await params;
  const { supabase, user, role } = await getAuthContext();
  if (role === 'admin') redirect('/admin');

  const search = await searchParams;
  const { data: series, error } = await supabase
    .from('manga_series')
    .select('id,creator_id,title,slug,synopsis,genre,cover_path,series_type,publication_status,created_at')
    .eq('slug', slug)
    .maybeSingle();
  if (error || !series) notFound();

  const isCreator = !!user && role === 'author' && series.creator_id === user.id;
  if (role === 'author' && !isCreator) redirect('/creator');
  if (series.publication_status !== 'published' && !isCreator) notFound();

  const canFollow = !!user && role === 'customer';
  const { data: followedRow } = canFollow
    ? await supabase
        .from('series_follows')
        .select('id')
        .eq('user_id', user.id)
        .eq('series_id', series.id)
        .maybeSingle()
    : { data: null };

  const isNovel = series.series_type === 'light_novel';
  const table = isNovel ? 'novel_chapters' : 'chapters';
  const { data: chapters } = await supabase
    .from(table)
    .select('id,chapter_number,title,access_type,created_at')
    .eq('series_id', series.id)
    .eq('status', 'published')
    .order('chapter_number', { ascending: search.sort === 'asc' });

  const firstChapter = search.sort === 'asc' ? chapters?.[0] : chapters?.[chapters.length - 1];

  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Discover</Link> /{' '}
        <Link href={isNovel ? '/light-novels' : '/manga'}>
          {isNovel ? 'Light Novels' : 'Manga'}
        </Link>{' '}
        / <strong>{series.title}</strong>
      </nav>

      {search.message && (
        <p className="notice" role="status">
          {search.message}
        </p>
      )}
      {search.error && (
        <p className="alert" role="alert">
          {search.error}
        </p>
      )}

      <section className="series-banner">
        <BookCover
          title={series.title}
          coverUrl={resolveCoverUrl(supabase, series.cover_path)}
          kicker={isNovel ? 'LIGHT NOVEL' : 'MANGA'}
          subtitle={series.genre || undefined}
          size="lg"
        />

        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <p className="eyebrow">
            {isNovel ? 'LIGHT NOVEL' : 'MANGA'}
            {series.genre ? ' · ' + series.genre : ''}
          </p>
          <h1>{series.title}</h1>
          <p className="muted" style={{ maxWidth: '68ch', fontSize: 15 }}>
            {series.synopsis || 'A serialized original story from Loxada Books creators.'}
          </p>
          <p className="muted" style={{ fontSize: 13.5, marginBottom: 18 }}>
            {chapters?.length ?? 0} published {chapters?.length === 1 ? 'chapter' : 'chapters'}
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {firstChapter && (
              <Link className="btn" href={`/read/${isNovel ? 'novel' : 'manga'}/${firstChapter.id}`}>
                <BookOpen className="ico-sm" /> Start reading
              </Link>
            )}
            {canFollow && (
              <form action={followSeries}>
                <input type="hidden" name="series_id" value={series.id} />
                <input type="hidden" name="slug" value={series.slug} />
                <button
                  className={followedRow ? 'btn btn-ghost' : 'btn btn-soft'}
                  type="submit"
                  disabled={!!followedRow}
                >
                  {followedRow ? (
                    <>
                      <BookmarkCheck className="ico-sm" /> In your library
                    </>
                  ) : (
                    <>
                      <Bookmark className="ico-sm" /> Add to library
                    </>
                  )}
                </button>
              </form>
            )}
            {!user && (
              <Link className="btn btn-ghost" href="/login">
                <Bookmark className="ico-sm" /> Log in to follow
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="series-workspace">
        <aside className="series-meta-panel">
          <h3>Genres</h3>
          <div className="series-tags">
            {(series.genre || 'Uncategorized')
              .split(/[,/]/)
              .map((g: string) => (
                <span key={g}>{g.trim()}</span>
              ))}
          </div>
          <h3>Format</h3>
          <p style={{ margin: 0 }}>{isNovel ? 'Light novel' : 'Manga'}</p>
          <h3>Status</h3>
          <p style={{ margin: '0 0 16px' }}>
            <span className="pill pill-published">{series.publication_status}</span>
          </p>
          {role !== 'author' && (
            <Link className="btn btn-sm btn-ghost" href="/shop" style={{ width: '100%' }}>
              Browse print editions
            </Link>
          )}
        </aside>

        <section>
          <div className="section-head" style={{ marginTop: 0 }}>
            <h2>Chapters</h2>
            <Link
              className="section-link"
              href={`/series/${series.slug}?sort=${search.sort === 'asc' ? 'desc' : 'asc'}`}
            >
              {search.sort === 'asc' ? 'Oldest first ↑' : 'Newest first ↓'}
            </Link>
          </div>

          {chapters?.length ? (
            <div className="chapter-list">
              {chapters.map((chapter) => (
                <Link
                  className="chapter-row"
                  key={chapter.id}
                  href={`/read/${isNovel ? 'novel' : 'manga'}/${chapter.id}`}
                >
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ display: 'block' }}>
                      Chapter {chapter.chapter_number}
                      {chapter.title ? ` — ${chapter.title}` : ''}
                    </strong>
                    <time className="muted" style={{ fontSize: 12 }} dateTime={chapter.created_at}>
                      {new Date(chapter.created_at).toLocaleDateString('en-PH', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </time>
                  </div>
                  <span
                    className={`pill ${chapter.access_type === 'paid' ? 'pill-accent' : 'pill-free'}`}
                  >
                    {chapter.access_type === 'paid' && <Lock className="ico-sm" />}
                    {chapter.access_type === 'paid' ? 'Paid' : 'Free'}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h2>No chapters yet</h2>
              <p>The creator has not published any chapters for this series.</p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
