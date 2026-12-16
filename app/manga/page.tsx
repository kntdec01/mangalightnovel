import Link from 'next/link';
import { enforcePublicBrowse } from '@/lib/auth/roles';
import { resolveCoverUrl } from '@/lib/commerce';
import BookCover from '@/components/ui/BookCover';

export const dynamic = 'force-dynamic';

export default async function MangaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; genre?: string; sort?: string }>;
}) {
  const params = await searchParams;
  const q = (params.q ?? '').trim().slice(0, 80);
  const genre = (params.genre ?? '').trim().slice(0, 60);
  const sort = params.sort === 'title' ? 'title' : 'newest';
  const { supabase: sb } = await enforcePublicBrowse();

  let req = sb
    .from('manga_series')
    .select('id,title,slug,genre,cover_path')
    .eq('series_type', 'manga')
    .eq('publication_status', 'published')
    .order(sort === 'title' ? 'title' : 'created_at', { ascending: sort === 'title' });
  if (q) req = req.ilike('title', `%${q.replace(/[%_]/g, '')}%`);
  if (genre) req = req.ilike('genre', `%${genre.replace(/[%_]/g, '')}%`);

  const [{ data, error }, { data: catalog }] = await Promise.all([
    req.limit(60),
    sb
      .from('manga_series')
      .select('genre')
      .eq('publication_status', 'published')
      .eq('series_type', 'manga'),
  ]);

  const genres = [
    ...new Set([
      'Action',
      'Adventure',
      'Comedy',
      'Drama',
      'Fantasy',
      'Horror',
      'Isekai',
      'Mystery',
      'Romance',
      'Sci-Fi',
      'Slice of Life',
      'Supernatural',
      ...(catalog ?? []).flatMap((x) =>
        String(x.genre ?? '')
          .split(/[,/]/)
          .map((g) => g.trim())
          .filter(Boolean),
      ),
    ]),
  ].sort();

  return (
    <>
      <div className="page-head">
        <p className="eyebrow">THE MANGA SHELF</p>
        <h1>Manga</h1>
        <p>Explore published manga series from Loxada creators.</p>
      </div>

      <nav className="genre-cloud" aria-label="Browse genres">
        <Link href="/manga" className={!genre ? 'selected' : ''}>
          All genres
        </Link>
        {genres.map((g) => (
          <Link
            key={g}
            className={genre === g ? 'selected' : ''}
            href={'/manga?' + new URLSearchParams({ genre: g, q, sort }).toString()}
          >
            {g}
          </Link>
        ))}
      </nav>

      <form className="filter-bar" action="/manga" method="get" role="search">
        <input
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Search manga titles…"
          aria-label="Search manga titles"
        />
        <select name="genre" defaultValue={genre} aria-label="Genre">
          <option value="">All genres</option>
          {genres.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <select name="sort" defaultValue={sort} aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="title">Title A–Z</option>
        </select>
        <button className="btn btn-sm" type="submit">
          Apply
        </button>
        {(q || genre || sort === 'title') && (
          <Link className="btn btn-sm btn-ghost" href="/manga">
            Clear
          </Link>
        )}
      </form>

      {error ? (
        <div className="empty-state">
          <h2>We could not load the manga shelf.</h2>
          <p>Please refresh and try again.</p>
        </div>
      ) : data?.length ? (
        <div className="cover-grid">
          {data.map((x) => (
            <Link className="title-card" key={x.id} href={`/series/${x.slug}`}>
              <BookCover
                title={x.title}
                coverUrl={resolveCoverUrl(sb, x.cover_path)}
                kicker="MANGA"
                subtitle={x.genre || undefined}
              />
              <h3>{x.title}</h3>
              <p>{x.genre || 'Manga'}</p>
            </Link>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <h2>{q || genre ? 'No matching manga found' : 'No manga published yet'}</h2>
          <p>
            {q || genre
              ? 'Try another title or clear your filter.'
              : 'New titles will appear here when creators publish them.'}
          </p>
        </div>
      )}
    </>
  );
}
