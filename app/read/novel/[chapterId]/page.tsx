import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAuthContext } from '@/lib/auth/roles';
import { createStorageAdminClient } from '@/lib/supabase/admin';
import NovelReader from './NovelReader';

export const dynamic = 'force-dynamic';

export default async function NovelChapterPage({
  params,
}: {
  params: Promise<{ chapterId: string }>;
}) {
  const { chapterId: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();

  const { supabase, user, role } = await getAuthContext();
  const admin = createStorageAdminClient();
  const chapterClient = admin ?? supabase;

  const { data: chapter, error: chapterError } = await chapterClient
    .from('novel_chapters')
    .select('id,series_id,chapter_number,title,status,access_type')
    .eq('id', id)
    .maybeSingle();
  if (chapterError) {
    return (
      <div className="alert" role="alert">
        The chapter could not be loaded. Please try again later.
      </div>
    );
  }
  if (!chapter) notFound();

  const { data: series } = await supabase
    .from('manga_series')
    .select('id,title,slug,creator_id,publication_status')
    .eq('id', chapter.series_id)
    .maybeSingle();
  if (!series) notFound();

  const isCreator = !!user && role === 'author' && user.id === series.creator_id;
  if (chapter.status !== 'published' || series.publication_status !== 'published') {
    if (!isCreator && role !== 'admin') notFound();
  }

  let hasPurchase = false;
  if (user && chapter.access_type === 'paid') {
    const { data: entitlement } = await supabase
      .from('novel_library')
      .select('id')
      .eq('user_id', user.id)
      .eq('novel_chapter_id', chapter.id)
      .maybeSingle();
    hasPurchase = !!entitlement;
  }

  const canRead = role === 'admin' || chapter.access_type !== 'paid' || isCreator || hasPurchase;
  if (!canRead) {
    return (
      <div className="empty-state">
        <p className="eyebrow">PREMIUM CHAPTER</p>
        <h1>Chapter access required</h1>
        <p>This light-novel chapter is paid. Sign in with an account that unlocked it to read.</p>
        {!user && (
          <Link className="btn" href="/login">
            Log in
          </Link>
        )}
        <p style={{ marginTop: 14 }}>
          <Link className="section-link" href={`/series/${series.slug}`}>
            Return to {series.title}
          </Link>
        </p>
      </div>
    );
  }

  const [{ data: chapterContent, error: contentError }, { data: chapters }, { data: prefs }] = await Promise.all([
    chapterClient
      .from('novel_chapters')
      .select('content')
      .eq('id', chapter.id)
      .maybeSingle(),
    supabase
      .from('novel_chapters')
      .select('id,chapter_number,title')
      .eq('series_id', series.id)
      .eq('status', 'published')
      .order('chapter_number', { ascending: true }),
    user && role === 'customer'
      ? supabase
          .from('user_reader_preferences')
          .select('font_size,theme,reader_mode,direction')
          .eq('user_id', user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (contentError || !chapterContent) {
    return (
      <div className="alert" role="alert">
        The chapter content could not be loaded. Please try again later.
      </div>
    );
  }

  const index = (chapters ?? []).findIndex((item) => item.id === chapter.id);
  const previous = index > 0 ? chapters?.[index - 1] : null;
  const next = index >= 0 && index < (chapters?.length ?? 0) - 1 ? chapters?.[index + 1] : null;
  const href = (targetId: number) => `/read/novel/${targetId}`;

  return (
    <>
      <div style={{ maxWidth: 860, margin: '0 auto 14px' }}>
        <nav className="crumbs">
          <Link href={`/series/${series.slug}`}>{series.title}</Link> /{' '}
          <span>Chapter {chapter.chapter_number}</span>
        </nav>
        <h1 style={{ fontSize: 'clamp(1.35rem, 2.3vw, 1.9rem)', margin: 0 }}>
          {chapter.title || `Chapter ${chapter.chapter_number}`}
        </h1>
      </div>

      <NovelReader
        chapterId={chapter.id}
        seriesId={chapter.series_id}
        content={chapterContent.content}
        initialFontSize={prefs?.font_size ?? 18}
        initialTheme={(prefs?.theme as 'paper' | 'night' | 'sepia') ?? 'paper'}
        isAuthenticated={!!user && role === 'customer'}
        backHref={`/series/${series.slug}`}
        previousHref={previous ? href(previous.id) : null}
        nextHref={next ? href(next.id) : null}
        chapters={chapters ?? []}
      />
    </>
  );
}
