import Link from 'next/link';
import { enforceReaderRole } from '@/lib/auth/roles';
import { formatPHP, resolveCoverUrl } from '@/lib/commerce';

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
  const { supabase } = await enforceReaderRole();
  const [{ data: series, error }, { data: products }, { data: mangaChapters }, { data: novelChapters }] = await Promise.all([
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
      .limit(24),
    supabase
      .from('novel_chapters')
      .select('id,series_id,chapter_number,title,created_at')
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(24),
  ]);

  const allChapters: FeedChapter[] = [
    ...(mangaChapters ?? []).map((c) => ({ ...c, kind: 'manga' as const })),
    ...(novelChapters ?? []).map((c) => ({ ...c, kind: 'novel' as const })),
  ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const updatedSeries = (series ?? []).filter((item) =>
    allChapters.some((c) => c.series_id === item.id),
  );

  return (
    <>
      <section className="collection-hero">
        <div>
          <span className="collection-kicker">THE LOXADA COLLECTION</span>
          <h1>Your next great<br />adventure awaits.</h1>
          <Link className="button" href="/manga">Explore collection</Link>
        </div>
        <div className="collection-books">
          {(series ?? []).slice(0, 2).map((item) => {
            const coverUrl = resolveCoverUrl(supabase, item.cover_path);
            return (
              <Link key={item.id} href={`/series/${item.slug}`} className="collection-book">
                {coverUrl ? <img src={coverUrl} alt={item.title} /> : <span>{item.title}</span>}
              </Link>
            );
          })}
        </div>
      </section>

      <div className="sectionhead">
        <h2>Recently updated</h2>
        <Link href="/manga">View all →</Link>
      </div>
      {error ? (
        <p className="empty-state">Unable to load titles. Please try again.</p>
      ) : updatedSeries.length ? (
        <div className="dex-updates collection-updates dex-feed">
          {updatedSeries.map((item) => {
            const coverUrl = resolveCoverUrl(supabase, item.cover_path);
            return (
              <article className="dex-update" key={item.id}>
                <Link className="dex-thumb" href={`/series/${item.slug}`}>
                  {coverUrl && <img src={coverUrl} alt={item.title} />}
                </Link>
                <div className="dex-info">
                  <Link className="dex-title" href={`/series/${item.slug}`}>{item.title}</Link>
                  <small>{item.genre || (item.series_type === 'light_novel' ? 'Light Novel' : 'Manga')}</small>
                  {allChapters
                    .filter((c) => c.series_id === item.id)
                    .slice(0, 3)
                    .map((c) => (
                      <Link className="dex-chapter" key={`${c.kind}-${c.id}`} href={`/read/${c.kind}/${c.id}`}>
                        <span>Chapter {c.chapter_number}{c.title ? ' · ' + c.title : ''}</span>
                        <time>{new Date(c.created_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}</time>
                      </Link>
                    ))}
                  <Link className="dex-all" href={`/series/${item.slug}`}>Show all chapters →</Link>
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

      <div className="sectionhead">
        <h2>Recently Added</h2>
        <Link href="/manga">View all →</Link>
      </div>
      {series?.length ? (
        <div className="lox-recent dex-shelf">
          {series.map((item) => {
            const coverUrl = resolveCoverUrl(supabase, item.cover_path);
            return (
              <Link className="title-card" key={item.id} href={`/series/${item.slug}`}>
                <div className="cover">
                  {coverUrl ? <img src={coverUrl} alt={item.title} /> : <span>Cover coming soon</span>}
                </div>
                <h3>{item.title}</h3>
                <p>{item.genre || (item.series_type === 'light_novel' ? 'Light Novel' : 'Manga')}</p>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          <p>No published titles yet. Creators can publish new manga and light novels from Creator Studio.</p>
        </div>
      )}

      {!!products?.length && (
        <>
          <div className="sectionhead">
            <h2>From the Store</h2>
            <Link href="/shop">Browse all →</Link>
          </div>
          <div className="lox-market">
            {products.map((p) => {
              const coverUrl = resolveCoverUrl(supabase, p.cover_path);
              return (
                <Link className="title-card" key={p.id} href={`/shop#product-${p.id}`}>
                  <div className="cover">
                    {coverUrl ? <img src={coverUrl} alt={p.title} /> : <span>{p.title}</span>}
                    <span className="fmt-badge">{p.format}</span>
                    <span className="price-badge">{formatPHP(Number(p.price))}</span>
                  </div>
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
