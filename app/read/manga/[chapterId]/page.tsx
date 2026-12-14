import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getAuthContext } from '@/lib/auth/roles';
import { createStorageAdminClient } from '@/lib/supabase/admin';
import MangaReader from './MangaReader';

export const dynamic = 'force-dynamic';

export default async function MangaChapterPage({
  params,
  searchParams,
}: {
  params: Promise<{ chapterId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { chapterId: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();

  const { supabase, user, role } = await getAuthContext();

  const { data: chapter } = await supabase
    .from('chapters')
    .select('id,series_id,chapter_number,title,status,access_type')
    .eq('id', id)
    .maybeSingle();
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
      .from('user_library')
      .select('id')
      .eq('user_id', user.id)
      .eq('chapter_id', chapter.id)
      .maybeSingle();
    hasPurchase = !!entitlement;
  }
  const canRead = role === 'admin' || chapter.access_type !== 'paid' || isCreator || hasPurchase;
  if (!canRead) {
    return (
      <div className="empty-state">
        <p className="eyebrow">PREMIUM CHAPTER</p>
        <h1>Chapter access required</h1>
        <p>This chapter is paid. Sign in with the account that unlocked it to read.</p>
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

  const admin = createStorageAdminClient();
  const pageClient = admin ?? supabase;
  const [{ data: pageRows, error: pageError }, { data: siblingChapters }, { data: prefs }] = await Promise.all([
    pageClient
      .from('chapter_pages')
      .select('id,page_number,image_path')
      .eq('chapter_id', chapter.id)
      .order('page_number', { ascending: true }),
    supabase
      .from('chapters')
      .select('id,chapter_number,title')
      .eq('series_id', series.id)
      .eq('status', 'published')
      .order('chapter_number', { ascending: true }),
    user && role === 'customer'
      ? supabase
          .from('user_reader_preferences')
          .select('reader_mode,direction')
          .eq('user_id', user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const pages: { id: number; page_number: number; image_url: string }[] = [];
  let pageDeliveryUnavailable = false;
  let pageSigningFailed = false;
  for (const row of pageRows ?? []) {
    const objectPath = row.image_path.replace(/^loxada-pages\//, '').replace(/^\//, '');
    if (!admin) {
      pageDeliveryUnavailable = true;
      continue;
    }
    const { data: signed, error } = await admin.storage
      .from('loxada-pages')
      .createSignedUrl(objectPath, 3600);
    if (error || !signed?.signedUrl) {
      pageSigningFailed = true;
      continue;
    }
    const imageUrl = signed.signedUrl;
    if (imageUrl) pages.push({ id: row.id, page_number: row.page_number, image_url: imageUrl });
  }

  const idx = (siblingChapters ?? []).findIndex((c) => c.id === chapter.id);
  const previous = idx > 0 ? siblingChapters?.[idx - 1] : null;
  const next =
    idx >= 0 && idx < (siblingChapters?.length ?? 0) - 1 ? siblingChapters?.[idx + 1] : null;

  const query = await searchParams;
  const requestedPage = Number(query.page ?? '1');
  const initialPage =
    Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  return (
    <>
      <div style={{ marginBottom: 14 }}>
        <nav className="crumbs">
          <Link href={`/series/${series.slug}`}>{series.title}</Link> /{' '}
          <span>Chapter {chapter.chapter_number}</span>
        </nav>
        <h1 style={{ fontSize: 'clamp(1.35rem, 2.3vw, 1.9rem)', margin: 0 }}>
          {chapter.title || `Chapter ${chapter.chapter_number}`}
        </h1>
      </div>

      {(pageError || pageDeliveryUnavailable || pageSigningFailed) && (
        <div className="alert">
          {pageDeliveryUnavailable
            ? 'Secure chapter page delivery is not configured on the server.'
            : pageSigningFailed
              ? 'Some chapter pages could not be securely prepared for reading. Please try again later.'
              : 'The chapter page list could not be loaded. Check page records and storage permissions.'}
        </div>
      )}

      <MangaReader
        pages={pages}
        chapterId={chapter.id}
        seriesId={chapter.series_id}
        initialPage={initialPage}
        initialMode={prefs?.reader_mode === 'single' ? 'single' : 'strip'}
        initialDirection={prefs?.direction === 'rtl' ? 'rtl' : 'ltr'}
        backHref={`/series/${series.slug}`}
        canSaveProgress={!!user && role === 'customer'}
        chapters={siblingChapters ?? []}
        previousHref={previous ? `/read/manga/${previous.id}` : null}
        nextHref={next ? `/read/manga/${next.id}` : null}
      />
    </>
  );
}
