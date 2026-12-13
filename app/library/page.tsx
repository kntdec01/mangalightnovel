import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Bookmark, Clock, Unlock } from 'lucide-react';
import { enforceReaderRole } from '@/lib/auth/roles';
import { resolveCoverUrl } from '@/lib/commerce';
import BookCover from '@/components/ui/BookCover';
import { unfollowSeries } from './actions';

export const dynamic = 'force-dynamic';

export default async function LibraryPage() {
  const { supabase, user } = await enforceReaderRole({
    requireAuth: true,
    loginMessage: 'Log in to view your library.',
  });
  if (!user) redirect('/login?message=' + encodeURIComponent('Log in to view your library.'));

  const [{ data: follows }, { data: progress }, { data: mangaUnlocked }, { data: novelUnlocked }] =
    await Promise.all([
      supabase
        .from('series_follows')
        .select(
          'series_id,created_at,manga_series!series_follows_series_id_fkey(id,title,slug,series_type,cover_path,publication_status)',
        )
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('reading_progress')
        .select(
          'series_id,chapter_id,novel_chapter_id,page_number,updated_at,manga_series!reading_progress_series_id_fkey(id,title,slug,series_type,cover_path),chapters!reading_progress_chapter_id_fkey(chapter_number,title),novel_chapters!reading_progress_novel_chapter_id_fkey(chapter_number,title)',
        )
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(20),
      supabase
        .from('user_library')
        .select('chapter_id,granted_at,chapters(id,chapter_number,title,manga_series(title,slug))')
        .eq('user_id', user.id)
        .order('granted_at', { ascending: false }),
      supabase
        .from('novel_library')
        .select(
          'novel_chapter_id,granted_at,novel_chapters(id,chapter_number,title,manga_series(title,slug))',
        )
        .eq('user_id', user.id)
        .order('granted_at', { ascending: false }),
    ]);

  const visibleFollows = (follows ?? []).filter((entry: any) => {
    const series = Array.isArray(entry.manga_series) ? entry.manga_series[0] : entry.manga_series;
    return series && series.publication_status === 'published';
  });

  return (
    <>
      <div className="page-head">
        <p className="eyebrow">YOUR SPACE</p>
        <h1>My Library</h1>
        <p>Your followed stories, reading progress, and unlocked digital chapters.</p>
      </div>

      <section className="section-head" style={{ marginTop: 12 }}>
        <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Bookmark className="ico" /> Following
        </h2>
        <span className="muted">{visibleFollows.length} series</span>
      </section>

      {visibleFollows.length ? (
        <div className="cover-grid">
          {visibleFollows.map((entry: any) => {
            const series = Array.isArray(entry.manga_series)
              ? entry.manga_series[0]
              : entry.manga_series;
            const coverUrl = resolveCoverUrl(supabase, series.cover_path);
            return (
              <article className="title-card" key={entry.series_id}>
                <Link href={`/series/${series.slug}`}>
                  <BookCover
                    title={series.title}
                    coverUrl={coverUrl}
                    kicker={series.series_type === 'light_novel' ? 'LIGHT NOVEL' : 'MANGA'}
                  />
                  <h3 style={{ marginTop: 8 }}>{series.title}</h3>
                  <p>{series.series_type === 'light_novel' ? 'Light Novel' : 'Manga'}</p>
                </Link>
                <form action={unfollowSeries}>
                  <input type="hidden" name="series_id" value={entry.series_id} />
                  <button className="btn btn-sm btn-ghost" type="submit" style={{ width: '100%' }}>
                    Unfollow
                  </button>
                </form>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          <h2>Your library is waiting</h2>
          <p>Follow a manga or light novel to keep track of releases here.</p>
          <Link className="btn" href="/manga">
            Explore manga
          </Link>
        </div>
      )}

      <section className="section-head">
        <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Clock className="ico" /> Continue reading
        </h2>
        <span className="muted">{progress?.length ?? 0} recent items</span>
      </section>

      {progress?.length ? (
        <div className="continue-grid">
          {progress.map((entry: any) => {
            const series = Array.isArray(entry.manga_series)
              ? entry.manga_series[0]
              : entry.manga_series;
            if (!series) return null;
            const isNovel = !!entry.novel_chapter_id && !entry.chapter_id;
            const chapter = isNovel
              ? Array.isArray(entry.novel_chapters)
                ? entry.novel_chapters[0]
                : entry.novel_chapters
              : Array.isArray(entry.chapters)
                ? entry.chapters[0]
                : entry.chapters;
            const href = isNovel
              ? `/read/novel/${entry.novel_chapter_id}`
              : `/read/manga/${entry.chapter_id}?page=${entry.page_number}`;
            return (
              <Link className="continue-card" href={href} key={entry.series_id}>
                <div className="continue-thumb">
                  <BookCover
                    title={series.title}
                    coverUrl={resolveCoverUrl(supabase, series.cover_path)}
                    kicker={isNovel ? 'NOVEL' : 'MANGA'}
                    size="sm"
                  />
                </div>
                <div className="continue-body">
                  <strong>{series.title}</strong>
                  <small>
                    Chapter {chapter?.chapter_number ?? '—'}
                    {chapter?.title ? ` · ${chapter.title}` : ''} (
                    {isNovel ? 'Light Novel' : `Page ${entry.page_number}`})
                  </small>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          <p>Your reading progress will appear here once you start reading.</p>
        </div>
      )}

      {((mangaUnlocked?.length ?? 0) > 0 || (novelUnlocked?.length ?? 0) > 0) && (
        <>
          <section className="section-head">
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Unlock className="ico" /> Unlocked digital chapters
            </h2>
            <span className="muted">
              {(mangaUnlocked?.length ?? 0) + (novelUnlocked?.length ?? 0)} chapters
            </span>
          </section>
          <div className="chapter-list">
            {(mangaUnlocked ?? []).map((item: any) => {
              const ch = Array.isArray(item.chapters) ? item.chapters[0] : item.chapters;
              const ser = Array.isArray(ch?.manga_series) ? ch.manga_series[0] : ch?.manga_series;
              if (!ch) return null;
              return (
                <Link className="chapter-row" key={`m-${item.chapter_id}`} href={`/read/manga/${ch.id}`}>
                  <strong>
                    {ser?.title ?? 'Manga'} — Chapter {ch.chapter_number}
                    {ch.title ? ` · ${ch.title}` : ''}
                  </strong>
                  <span className="pill">Manga</span>
                </Link>
              );
            })}
            {(novelUnlocked ?? []).map((item: any) => {
              const ch = Array.isArray(item.novel_chapters)
                ? item.novel_chapters[0]
                : item.novel_chapters;
              const ser = Array.isArray(ch?.manga_series) ? ch.manga_series[0] : ch?.manga_series;
              if (!ch) return null;
              return (
                <Link
                  className="chapter-row"
                  key={`n-${item.novel_chapter_id}`}
                  href={`/read/novel/${ch.id}`}
                >
                  <strong>
                    {ser?.title ?? 'Light Novel'} — Chapter {ch.chapter_number}
                    {ch.title ? ` · ${ch.title}` : ''}
                  </strong>
                  <span className="pill">Light Novel</span>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
