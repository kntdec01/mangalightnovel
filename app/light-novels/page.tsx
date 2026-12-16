import Link from 'next/link';
import { enforcePublicBrowse } from '@/lib/auth/roles';
import { resolveCoverUrl } from '@/lib/commerce';
import BookCover from '@/components/ui/BookCover';

export const dynamic = 'force-dynamic';

export default async function NovelsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string }>;
}) {
  const params = await searchParams;
  const q = (params.q ?? '').trim().slice(0, 80);
  const sort = params.sort === 'title' ? 'title' : 'newest';
  const { supabase: sb } = await enforcePublicBrowse();

  let req = sb
    .from('manga_series')
    .select('id,title,slug,genre,cover_path')
    .eq('series_type', 'light_novel')
    .eq('publication_status', 'published')
    .order(sort === 'title' ? 'title' : 'created_at', { ascending: sort === 'title' });
  if (q) req = req.ilike('title', `%${q.replace(/[%_]/g, '')}%`);
  const { data, error } = await req.limit(60);

  return (
    <>
      <div className="page-head">
        <p className="eyebrow">THE NOVEL SHELF</p>
        <h1>Light Novels</h1>
        <p>Discover serialized stories and written adventures.</p>
      </div>

      <form className="filter-bar" action="/light-novels" method="get" role="search">
        <input
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Search light novels…"
          aria-label="Search light novels"
        />
        <select name="sort" defaultValue={sort} aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="title">Title A–Z</option>
        </select>
        <button className="btn btn-sm" type="submit">
          Search
        </button>
        {(q || sort === 'title') && (
          <Link className="btn btn-sm btn-ghost" href="/light-novels">
            Clear
          </Link>
        )}
      </form>

      {error ? (
        <div className="empty-state">
          <h2>We could not load the novel shelf.</h2>
          <p>Please refresh and try again.</p>
        </div>
      ) : data?.length ? (
        <div className="cover-grid">
          {data.map((x) => (
            <Link className="title-card" key={x.id} href={`/series/${x.slug}`}>
              <BookCover
                title={x.title}
                coverUrl={resolveCoverUrl(sb, x.cover_path)}
                kicker="LIGHT NOVEL"
                subtitle={x.genre || undefined}
              />
              <h3>{x.title}</h3>
              <p>{x.genre || 'Light Novel'}</p>
            </Link>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <h2>{q ? 'No matching light novels found' : 'No light novels published yet'}</h2>
          <p>
            {q
              ? 'Try another title or clear your search.'
              : 'New titles will appear here when creators publish them.'}
          </p>
        </div>
      )}
    </>
  );
}
