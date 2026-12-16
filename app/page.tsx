import Link from 'next/link';
import { ArrowRight, BookOpen, Clock, ShoppingBag, Sparkles } from 'lucide-react';
import { enforcePublicBrowse } from '@/lib/auth/roles';
import { formatPHP, resolveCoverUrl } from '@/lib/commerce';
import BookCover from '@/components/ui/BookCover';

export const dynamic = 'force-dynamic';

type FeedChapter = {
  id: number;
  series_id: number;
  chapter_number: number;
  title: string | null;
  created_at: string;
  kind: 'manga' | 'novel';
};

export default async function HomePage() {
  const { supabase, user, role } = await enforcePublicBrowse();

  const [
    { data: series, error },
    { data: products },
    { data: mangaChapters },
    { data: novelChapters },
    { data: progress },
  ] = await Promise.all([
    supabase
      .from('manga_series')
      .select('id,title,slug,synopsis,genre,cover_path,series_type')
      .eq('publication_status', 'published')
      .order('id', { ascending: false })
      .limit(12),
    supabase
      .from('products')
      .select('id,title,slug,format,cover_path,price')
      .eq('status', 'active')
      .order('id', { ascending: false })
      .limit(6),
    supabase
      .from('chapters')
      .select('id,series_id,chapter_number,title,created_at')
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(36),
    supabase
      .from('novel_chapters')
      .select('id,series_id,chapter_number,title,created_at')
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(36),
    user && role === 'customer'
      ? supabase
          .from('reading_progress')
          .select(
            'series_id,chapter_id,novel_chapter_id,page_number,manga_series!reading_progress_series_id_fkey(id,title,slug,series_type,cover_path),chapters!reading_progress_chapter_id_fkey(chapter_number,title),novel_chapters!reading_progress_novel_chapter_id_fkey(chapter_number,title)',
          )
          .eq('user_id', user.id)
          .order('updated_at', { ascending: false })
          .limit(4)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const allChapters: FeedChapter[] = [
    ...(mangaChapters ?? []).map((c) => ({ ...c, kind: 'manga' as const })),
    ...(novelChapters ?? []).map((c) => ({ ...c, kind: 'novel' as const })),
  ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const updatedSeries = (series ?? [])
    .filter((item) => allChapters.some((c) => c.series_id === item.id))
    .slice(0, 6);

  const genres = ['Action', 'Fantasy', 'Mystery', 'Romance', 'Sci-Fi', 'Slice of Life', 'Adventure'];

  return (
    <>
      <section className="hero-stage">
        <div>
          <p className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Sparkles className="ico-sm" /> THE LOXADA COLLECTION
          </p>
          <h1>Your next great adventure awaits.</h1>
          <p className="hero-lead">
            Explore serialized manga and light novels from independent creators, save your reading
            progress across devices, and collect physical &amp; digital editions.
          </p>
          <div className="hero-actions">
            <Link className="btn" href="/manga">
              <BookOpen className="ico-sm" /> Explore Manga
            </Link>
            <Link className="btn btn-ghost" href="/light-novels">
              Light Novels
            </Link>
            <Link className="btn btn-soft" href="/shop">
              <ShoppingBag className="ico-sm" /> Visit Bookstore
            </Link>
          </div>
        </div>

        <div className="hero-showcase">
          {(series ?? []).slice(0, 2).map((item) => {
            const coverUrl = resolveCoverUrl(supabase, item.cover_path);
            return (
              <Link key={item.id} href={`/series/${item.slug}`} className="hero-book">
                <BookCover
                  title={item.title}
                  coverUrl={coverUrl}
                  kicker={item.series_type === 'light_novel' ? 'LIGHT NOVEL' : 'MANGA'}
                  subtitle={item.genre || undefined}
                />
              </Link>
            );
          })}
        </div>
      </section>

      <nav className="genre-cloud" aria-label="Quick genres">
        {genres.map((g) => (
          <Link key={g} href={`/manga?genre=${encodeURIComponent(g)}`}>
            {g}
          </Link>
        ))}
      </nav>

      {!!progress?.length && (
        <>
          <div className="section-head">
            <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Clock className="ico" /> Continue reading
            </h2>
            <Link className="section-link" href="/library">
              My Library <ArrowRight className="ico-sm" />
            </Link>
          </div>
          <div className="continue-grid">
            {progress.map((entry: any) => {
              const s = Array.isArray(entry.manga_series)
                ? entry.manga_series[0]
                : entry.manga_series;
              if (!s) return null;
              const isNovel = !!entry.novel_chapter_id && !entry.chapter_id;
              const ch = isNovel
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
                <Link className="continue-card" key={entry.series_id} href={href}>
                  <div className="continue-thumb">
                    <BookCover
                      title={s.title}
                      coverUrl={resolveCoverUrl(supabase, s.cover_path)}
                      kicker={isNovel ? 'NOVEL' : 'MANGA'}
                      size="sm"
                    />
                  </div>
                  <div className="continue-body">
                    <strong>{s.title}</strong>
                    <small>
                      Chapter {ch?.chapter_number ?? '—'} ·{' '}
                      {isNovel ? 'Light Novel' : `Page ${entry.page_number}`}
                    </small>
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}

      <div className="section-head">
        <h2>Latest chapter updates</h2>
        <Link className="section-link" href="/manga">
          Browse all <ArrowRight className="ico-sm" />
        </Link>
      </div>
      {error ? (
        <p className="alert">Unable to load titles. Please try again.</p>
      ) : updatedSeries.length ? (
        <div className="updates-feed">
          {updatedSeries.map((item) => {
            const coverUrl = resolveCoverUrl(supabase, item.cover_path);
            return (
              <article className="update-card" key={item.id}>
                <Link href={`/series/${item.slug}`}>
                  <BookCover
                    title={item.title}
                    coverUrl={coverUrl}
                    kicker={item.series_type === 'light_novel' ? 'NOVEL' : 'MANGA'}
                    size="sm"
                  />
                </Link>
                <div className="update-info">
                  <Link className="update-title" href={`/series/${item.slug}`}>
                    {item.title}
                  </Link>
                  <span className="update-genre">
                    {item.genre || (item.series_type === 'light_novel' ? 'Light Novel' : 'Manga')}
                  </span>
                  {allChapters
                    .filter((c) => c.series_id === item.id)
                    .slice(0, 3)
                    .map((c) => (
                      <Link
                        className="update-chap"
                        key={`${c.kind}-${c.id}`}
                        href={`/read/${c.kind}/${c.id}`}
                      >
                        <span>
                          Ch. {c.chapter_number}
                          {c.title ? ` · ${c.title}` : ''}
                        </span>
                        <time>
                          {new Date(c.created_at).toLocaleDateString('en-PH', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </time>
                      </Link>
                    ))}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          <p>Published chapter updates will appear here as creators release new chapters.</p>
        </div>
      )}

      <div className="section-head">
        <h2>Recently added</h2>
        <Link className="section-link" href="/manga">
          View catalog <ArrowRight className="ico-sm" />
        </Link>
      </div>
      {series?.length ? (
        <div className="cover-shelf">
          {series.map((item) => {
            const coverUrl = resolveCoverUrl(supabase, item.cover_path);
            return (
              <Link className="title-card" key={item.id} href={`/series/${item.slug}`}>
                <BookCover
                  title={item.title}
                  coverUrl={coverUrl}
                  kicker={item.series_type === 'light_novel' ? 'LIGHT NOVEL' : 'MANGA'}
                  subtitle={item.genre || undefined}
                >
                  <span className="cover-badge-top">
                    {item.series_type === 'light_novel' ? 'Light Novel' : 'Manga'}
                  </span>
                </BookCover>
                <h3>{item.title}</h3>
                <p>{item.genre || 'Serialized'}</p>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          <p>No published titles yet.</p>
        </div>
      )}

      {!!products?.length && (
        <>
          <div className="section-head">
            <h2>From the bookstore</h2>
            <Link className="section-link" href="/shop">
              Browse bookstore <ArrowRight className="ico-sm" />
            </Link>
          </div>
          <div className="cover-grid">
            {products.map((p) => {
              const coverUrl = resolveCoverUrl(supabase, p.cover_path);
              return (
                <Link className="title-card" key={p.id} href={`/shop#product-${p.id}`}>
                  <BookCover
                    title={p.title}
                    coverUrl={coverUrl}
                    kicker={p.format.toUpperCase()}
                    subtitle="Bookstore Edition"
                  >
                    <span className="cover-badge-top">{p.format}</span>
                    <span className="cover-badge-price">{formatPHP(Number(p.price))}</span>
                  </BookCover>
                  <h3>{p.title}</h3>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
