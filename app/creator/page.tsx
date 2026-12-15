import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  PenTool,
  PlusCircle,
  UploadCloud,
} from 'lucide-react';
import { FilePreviewField } from '@/components/creator/FilePreviewField';
import MangaChapterUploadForm from '@/components/creator/MangaChapterUploadForm';
import BookCover from '@/components/ui/BookCover';
import { getAuthContext } from '@/lib/auth/roles';
import { resolveCoverUrl } from '@/lib/commerce';
import {
  applyAsCreator,
  createNovelChapter,
  createSeries,
  submitSeriesForReview,
  removeDraftManga,
  hideManga,
} from './actions';

export const dynamic = 'force-dynamic';

type CreatorTab = 'series' | 'new-series' | 'upload';

export default async function CreatorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string; tab?: string; series?: string }>;
}) {
  const params = await searchParams;
  const activeTab: CreatorTab =
    params.tab === 'new-series' || params.tab === 'upload' ? params.tab : 'series';
  const selectedSeriesId = Number(params.series) || undefined;

  const { supabase: sb, user, profile, role } = await getAuthContext();
  if (role === 'admin') redirect('/admin');

  if (!user) {
    return (
      <section className="empty-state" style={{ marginTop: 24 }}>
        <PenTool className="ico-lg" style={{ margin: '0 auto 10px', opacity: 0.7 }} />
        <h1>Loxada Creator Studio</h1>
        <p>Log in with your reader account to apply as an author or publish original series and chapters.</p>
        <Link className="btn" href="/login?next=/creator">
          Log in to continue
        </Link>
        <Link className="btn btn-ghost" href="/signup/creator">Create Creator Account</Link>
      </section>
    );
  }

  const [{ data: apps }, { data: series }] = await Promise.all([
    sb
      .from('author_applications')
      .select('id,pen_name,status,review_note,created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1),
    role === 'author'
      ? sb
          .from('manga_series')
          .select('id,title,slug,genre,synopsis,cover_path,series_type,publication_status,review_note,created_at')
          .eq('creator_id', user.id)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const app = apps?.[0];
  const approved = role === 'author';
  const allSeries = series ?? [];
  const mangaSeries = allSeries.filter((s) => s.series_type === 'manga');
  const novelSeries = allSeries.filter((s) => s.series_type === 'light_novel');
  const publishedCount = allSeries.filter((s) => s.publication_status === 'published').length;
  const pendingOrDraftCount = allSeries.filter(
    (s) => s.publication_status === 'pending' || s.publication_status === 'draft',
  ).length;

  const preselectedManga = mangaSeries.find((s) => s.id === selectedSeriesId)?.id ?? mangaSeries[0]?.id;
  const preselectedNovel = novelSeries.find((s) => s.id === selectedSeriesId)?.id ?? novelSeries[0]?.id;

  if (!approved) {
    return (
      <div style={{ maxWidth: 680, margin: '0 auto' }}>
        <div className="console-hero">
          <div>
            <p className="eyebrow">CREATOR ONBOARDING</p>
            <h1>Become a Loxada Creator</h1>
            <p>
              Signed in as {profile?.display_name || user.email}. Apply to publish manga and light novels directly
              to readers.
            </p>
          </div>
        </div>

        {params.error && (
          <div className="alert" role="alert">
            <p style={{ margin: 0 }}>{params.error}</p>
          </div>
        )}
        {params.message && (
          <div className="notice" role="status">
            <p style={{ margin: 0 }}>{params.message}</p>
          </div>
        )}

        <section className="panel">
          {app?.status === 'pending' ? (
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="pill pill-pending">Pending review</span>
                <strong>Pen name: {app.pen_name}</strong>
              </div>
              <p className="muted" style={{ margin: 0 }}>
                Our editorial team is reviewing your application submitted on{' '}
                {new Date(app.created_at).toLocaleDateString('en-PH')}. We will activate Creator Studio as soon as it is
                approved.
              </p>
            </div>
          ) : app?.status === 'approved' ? (
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="pill pill-approved">Approved</span>
                <strong>Welcome to Loxada Creators</strong>
              </div>
              <p className="muted" style={{ margin: 0 }}>
                Your application was approved. Refresh this page or sign in again if your Creator Studio workspace has
                not appeared yet.
              </p>
            </div>
          ) : (
            <>
              <div className="panel-head">
                <h2>Creator verification form</h2>
                {app?.status === 'rejected' && <span className="pill pill-rejected">Revision requested</span>}
              </div>
              {app?.review_note && (
                <p className="alert" role="status">
                  Review note: {app.review_note}
                </p>
              )}
              <form action={applyAsCreator} className="auth-form">
                <label>
                  Pen name
                  <input
                    name="pen_name"
                    required
                    minLength={2}
                    maxLength={80}
                    defaultValue={app?.pen_name ?? ''}
                    placeholder="Your author or studio name"
                  />
                </label>
                <label>
                  Short biography
                  <textarea
                    name="biography"
                    rows={4}
                    maxLength={2000}
                    placeholder="Share your creative background, genres, and upcoming stories."
                  />
                </label>
                <label>
                  Portfolio URL (optional)
                  <input name="portfolio_url" type="url" placeholder="https://..." />
                </label>
                <button className="btn" type="submit">
                  Submit creator application
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="console-shell">
      <aside className="console-sidebar">
        <p className="eyebrow">PUBLISHING</p>
        <h2>Creator Studio</h2>
        <nav aria-label="Creator studio sections"><Link href="/creator/earnings">Earnings &amp; Payouts</Link><Link href="/creator/manga-import"><UploadCloud className="ico-sm" /> ZIP Manga Importer</Link>
          <Link href="/creator" className={activeTab === 'series' ? 'is-active' : ''}>
            <BookOpen className="ico-sm" /> My Series ({allSeries.length})
          </Link>
          <Link href="/creator?tab=new-series" className={activeTab === 'new-series' ? 'is-active' : ''}>
            <PlusCircle className="ico-sm" /> Create Series
          </Link>
          <Link href="/creator?tab=upload" className={activeTab === 'upload' ? 'is-active' : ''}>
            <UploadCloud className="ico-sm" /> Upload Chapter
          </Link>
        </nav>
      </aside>

      <div className="console-main">
        <div className="console-hero">
          <div>
            <p className="eyebrow">CREATOR WORKSPACE</p>
            <h1>Creator Studio</h1>
            <p>
              Welcome back, {profile?.display_name || user.email}. Draft new titles, upload chapters, and track
              editorial reviews.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Link className="btn btn-sm" href="/creator/manga-import"><UploadCloud className="ico-sm" /> Import manga ZIP</Link>
            <Link className="btn btn-sm btn-ghost" href="/creator?tab=new-series">
              <PlusCircle className="ico-sm" /> New series
            </Link>
            <Link className="btn btn-sm" href="/creator?tab=upload">
              <UploadCloud className="ico-sm" /> Upload chapter
            </Link>
          </div>
        </div>

        {params.error && (
          <div className="alert" role="alert">
            <p style={{ margin: 0 }}>{params.error}</p>
          </div>
        )}
        {params.message && (
          <div className="notice" role="status">
            <p style={{ margin: 0 }}>{params.message}</p>
          </div>
        )}

        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-card-top">
              <span>Your series</span>
              <Layers className="ico-sm" />
            </div>
            <strong>{allSeries.length}</strong>
          </div>
          <div className="kpi-card">
            <div className="kpi-card-top">
              <span>Published live</span>
              <CheckCircle2 className="ico-sm" />
            </div>
            <strong>{publishedCount}</strong>
          </div>
          <div className="kpi-card">
            <div className="kpi-card-top">
              <span>Drafts &amp; in review</span>
              <Clock className="ico-sm" />
            </div>
            <strong>{pendingOrDraftCount}</strong>
          </div>
        </div>

        <nav className="tabs-bar" aria-label="Studio workspace views">
          <Link href="/creator/manga-import">ZIP Manga Importer</Link>
          <Link href="/creator" className={activeTab === 'series' ? 'is-active' : ''}>
            My Series ({allSeries.length})
          </Link>
          <Link href="/creator?tab=new-series" className={activeTab === 'new-series' ? 'is-active' : ''}>
            Create New Series
          </Link>
          <Link href="/creator?tab=upload" className={activeTab === 'upload' ? 'is-active' : ''}>
            Upload Chapter
          </Link>
        </nav>

        {activeTab === 'series' && (
          <section className="panel">
            <div className="panel-head">
              <h2>Your catalog ({allSeries.length})</h2>
              <Link className="btn btn-sm" href="/creator?tab=new-series">
                <PlusCircle className="ico-sm" /> Create series
              </Link>
            </div>

            {!allSeries.length ? (
              <div className="empty-state">
                <BookOpen className="ico-lg" style={{ margin: '0 auto 10px', opacity: 0.6 }} />
                <h2>No series yet</h2>
                <p>Start by creating a Manga or Light Novel draft with a synopsis and optional cover image.</p>
                <Link className="btn" href="/creator?tab=new-series">
                  Create your first series
                </Link>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 14 }}>
                {allSeries.map((s) => {
                  const coverUrl = resolveCoverUrl(sb, s.cover_path);
                  const kindLabel = s.series_type === 'light_novel' ? 'Light Novel' : 'Manga';
                  return (
                    <article
                      key={s.id}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '76px minmax(0, 1fr)',
                        gap: 16,
                        padding: 16,
                        borderRadius: 'var(--lx-radius-sm)',
                        border: '1px solid var(--lx-border)',
                        background: 'var(--lx-bg)',
                        alignItems: 'start',
                      }}
                    >
                      <BookCover title={s.title} coverUrl={coverUrl} kicker={kindLabel} size="sm" />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 8,
                            alignItems: 'center',
                            marginBottom: 6,
                          }}
                        >
                          <strong style={{ fontSize: 16 }}>{s.title}</strong>
                          <span className={`pill pill-${s.publication_status}`}>{s.publication_status}</span>
                          <span className="pill">{kindLabel}</span>
                          {s.genre && (
                            <span className="muted" style={{ fontSize: 12.5 }}>
                              {s.genre}
                            </span>
                          )}
                        </div>

                        {s.synopsis && (
                          <p
                            className="muted"
                            style={{
                              margin: '0 0 10px',
                              fontSize: 13.5,
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                            }}
                          >
                            {s.synopsis}
                          </p>
                        )}

                        {s.review_note && (
                          <p className="muted" style={{ margin: '0 0 10px', fontSize: 13 }}>
                            <strong>Editorial note:</strong> {s.review_note}
                          </p>
                        )}

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                          {(s.series_type === 'manga' ? ['draft','pending','approved'].includes(s.publication_status) : ['draft','rejected'].includes(s.publication_status)) && (
                            <form action={submitSeriesForReview}>
                              <input type="hidden" name="series_id" value={s.id} />
                              <button className="btn btn-sm" type="submit">
                                {s.series_type === 'manga' ? 'Publish manga' : 'Submit for review'}
                              </button>
                            </form>
                          )}
                          {s.series_type === "manga" && <Link className="btn btn-sm" href={`/creator/manage/${s.id}`}>Manage manga</Link>}
                          {s.series_type === 'manga' && ['draft','published'].includes(s.publication_status) && (
                            <details style={{flexBasis:'100%'}}>
                              <summary style={{cursor:'pointer',color:'#a33'}}> {s.publication_status === 'draft' ? 'Delete manga' : 'Unpublish manga'} </summary>
                              <form action={s.publication_status === 'draft' ? removeDraftManga : hideManga} style={{display:'grid',gap:8,marginTop:8}}>
                                <input type="hidden" name="id" value={s.id}/>
                                <p className="muted">{s.publication_status === 'draft' ? 'Permanently remove this draft and its chapter/page records. Published chapters or protected reader history prevent deletion.' : 'Hide this manga and its linked product before deletion. Purchased access and order history are protected.'}</p>
                                <label><input type="checkbox" name="confirm" value="yes" required/> I confirm this action for {s.title}.</label>
                                <div><button type="submit" className="btn btn-sm btn-ghost" style={{color:'#a33'}}>{s.publication_status === 'draft' ? 'Confirm delete' : 'Confirm unpublish'}</button></div>
                              </form>
                            </details>
                          )}
                          <Link className="btn btn-sm btn-ghost" href={`/creator?tab=upload&series=${s.id}`}>
                            <UploadCloud className="ico-sm" /> Add chapter
                          </Link>
                          {s.publication_status === 'published' && (
                            <Link className="btn btn-sm btn-soft" href={`/series/${s.slug}`}>
                              View published page
                            </Link>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'new-series' && (
          <section className="panel">
            <div className="panel-head">
              <h2>Create a new series</h2>
              <Link className="btn btn-sm" href="/creator/manga-import">Import title, cover &amp; chapters from ZIP</Link>
              <span className="pill pill-draft">Starts as draft</span>
            </div>
            <form action={createSeries} className="auth-form">
              <div className="panel-grid-2">
                <label>
                  Series title
                  <input
                    name="title"
                    required
                    minLength={2}
                    maxLength={140}
                    placeholder="Enter your story title"
                  />
                </label>
                <label>
                  Format
                  <select name="series_type" defaultValue="manga">
                    <option value="manga">Manga (illustrated chapters)</option>
                    <option value="light_novel">Light Novel (prose chapters)</option>
                  </select>
                </label>
              </div>
              <label>
                Genres (comma separated)
                <input name="genre" maxLength={100} placeholder="Action, Fantasy, Slice of Life" />
              </label>
              <label>
                Synopsis
                <textarea
                  name="synopsis"
                  rows={4}
                  maxLength={5000}
                  placeholder="Introduce the setting, premise, and characters..."
                />
              </label>
              <FilePreviewField
                name="cover"
                label="Cover image (optional)"
                accept="image/jpeg,image/png,image/webp"
                helper="Recommended 2:3 portrait cover (JPG, PNG, or WebP). Generative cover art is used if omitted."
              />
              <div>
                <button className="btn" type="submit">
                  <PlusCircle className="ico-sm" /> Save series draft
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === 'upload' && (
          <div style={{ display: 'grid', gap: 18 }}>
            {!allSeries.length && (
              <section className="empty-state">
                <h2>Create a series before uploading chapters</h2>
                <p>Chapters attach to one of your Manga or Light Novel series.</p>
                <Link className="btn" href="/creator?tab=new-series">
                  Create a series first
                </Link>
              </section>
            )}

            {mangaSeries.length > 0 && (
              <section className="panel">
                <div className="panel-head">
                  <h2>
                    <UploadCloud className="ico" style={{ verticalAlign: '-3px', marginRight: 8 }} />
                    Upload Manga chapter
                  </h2>
                  <span className="pill">{mangaSeries.length} manga series</span>
                </div>
                <MangaChapterUploadForm
                  series={mangaSeries.map(({ id, title }) => ({ id, title }))}
                  selectedSeriesId={preselectedManga}
                />
              </section>
            )}

            {novelSeries.length > 0 && (
              <section className="panel">
                <div className="panel-head">
                  <h2>
                    <FileText className="ico" style={{ verticalAlign: '-3px', marginRight: 8 }} />
                    Publish Light Novel chapter
                  </h2>
                  <span className="pill">{novelSeries.length} novel series</span>
                </div>
                <form action={createNovelChapter} className="auth-form">
                  <div className="panel-grid-2">
                    <label>
                      Light Novel series
                      <select name="series_id" defaultValue={preselectedNovel} required>
                        {novelSeries.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Access tier
                      <select name="access_type" defaultValue="free">
                        <option value="free">Free to read</option>
                        <option value="paid">Paid / Premium</option>
                      </select>
                    </label>
                    <label>
                      Chapter number
                      <input type="number" name="chapter_number" step="0.1" min="0" required placeholder="e.g. 1" />
                    </label>
                    <label>
                      Chapter title (optional)
                      <input name="title" maxLength={140} placeholder="e.g. Ash and Moonlight" />
                    </label>
                  </div>
                  <label>
                    Chapter prose
                    <textarea
                      name="content"
                      rows={12}
                      required
                      minLength={20}
                      placeholder="Write or paste your chapter paragraphs separated by blank lines..."
                    />
                  </label>
                  <div>
                    <button className="btn" type="submit">
                      Submit light novel chapter for review
                    </button>
                  </div>
                </form>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
