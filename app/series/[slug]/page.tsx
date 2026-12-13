import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth/roles';
import { followSeries } from '../actions';

export const dynamic = 'force-dynamic';

export default async function SeriesPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ message?: string; error?: string; sort?: string }> }) {
  const { slug } = await params;
  const { supabase, user, role } = await getAuthContext();
  if (role === 'admin') redirect('/admin');

  const search = await searchParams;
  const { data: series, error } = await supabase.from('manga_series')
    .select('id,creator_id,title,slug,synopsis,genre,cover_path,series_type,publication_status,created_at')
    .eq('slug', slug).maybeSingle();
  if (error || !series) notFound();

  const isCreator = !!user && role === 'author' && series.creator_id === user.id;
  if (role === 'author' && !isCreator) redirect('/creator');
  if (series.publication_status !== 'published' && !isCreator) notFound();

  const canFollow = !!user && role === 'customer';
  const { data: followedRow } = canFollow ? await supabase.from('series_follows').select('id').eq('user_id', user.id).eq('series_id', series.id).maybeSingle() : { data: null };
  const isNovel = series.series_type === 'light_novel';
  const table = isNovel ? 'novel_chapters' : 'chapters';
  const { data: chapters } = await supabase.from(table)
    .select('id,chapter_number,title,synopsis,access_type,created_at')
    .eq('series_id', series.id).eq('status', 'published')
    .order('chapter_number', { ascending: search.sort === 'asc' });

  return <>
    <p className="crumbs"><Link href="/">Discover</Link> / <Link href={isNovel ? '/light-novels' : '/manga'}>{isNovel ? 'Light Novels' : 'Manga'}</Link> / <b>{series.title}</b></p>
    {search.message && <p className="empty-state">{search.message}</p>}
    {search.error && <p className="alert">{search.error}</p>}
    <section className="card detail">
      <div className="cover big">{series.cover_path ? <img src={/^https?:\/\//i.test(series.cover_path)?series.cover_path:supabase.storage.from('loxada-covers').getPublicUrl(series.cover_path).data.publicUrl} alt={series.title}/> : <span>Cover coming soon</span>}</div>
      <div>
        <p className="eyebrow">{isNovel ? 'LIGHT NOVEL' : 'MANGA'}{series.genre ? ' · ' + series.genre : ''}</p>
        <h1>{series.title}</h1>
        <p>{series.synopsis || 'A new story from the Loxada Books creator community.'}</p>
        <p className="muted">{chapters?.length ?? 0} published {chapters?.length === 1 ? 'chapter' : 'chapters'}</p>
        {canFollow && <form action={followSeries}><input type="hidden" name="series_id" value={series.id}/><input type="hidden" name="slug" value={series.slug}/><button className="button" type="submit" disabled={!!followedRow}>{followedRow ? 'In your library' : 'Add to my library'}</button></form>}
        {!user && <Link className="button button-ghost" href="/login">Log in to save this series</Link>}
      </div>
    </section>
    <div className="series-workspace"><aside className="series-meta"><h2>Title information</h2><h3>Genres</h3><div className="series-tags">{(series.genre||"Uncategorized").split(/[,/]/).map((g:string)=><span key={g}>{g.trim()}</span>)}</div><h3>Format</h3><p>{isNovel?"Light novel":"Manga"}</p><h3>Publication</h3><p>Published</p><Link href="/shop">Browse bookstore</Link></aside><section className="series-chapters"><div className="sectionhead"><h2>Chapters</h2><Link href={`/series/${series.slug}?sort=${search.sort==="asc"?"desc":"asc"}`}>{search.sort==="asc"?"Oldest first ↑":"Newest first ↓"}</Link></div>
    {chapters?.length ? <div className="series-chapter-list">
      {chapters.map((chapter) => <Link className="chapter-row" key={chapter.id} href={`/read/${isNovel ? 'novel' : 'manga'}/${chapter.id}`}>
        <div className="cr-top">
          <span className="cr-title">Chapter {chapter.chapter_number}{chapter.title ? ' — ' + chapter.title : ''}</span>
          <span className={`pill ${chapter.access_type === 'paid' ? 'pill-paid' : 'pill-free'}`}>{chapter.access_type === 'paid' ? 'Paid' : 'Free'}</span>
        </div>
        <div className="cr-bottom"><time dateTime={chapter.created_at}>{new Date(chapter.created_at).toLocaleDateString("en-PH",{year:"numeric",month:"short",day:"numeric"})}</time></div>
        {chapter.synopsis && <div className="cr-bottom"><span className="muted">{chapter.synopsis}</span></div>}
      </Link>)}
    </div> : <div className="empty-state"><h2>No chapters yet</h2><p>The creator hasn't published any chapters for this series.</p></div>}
    </section></div>
  </>;
}
