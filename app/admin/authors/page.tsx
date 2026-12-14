import Link from 'next/link';
import { ExternalLink, UserCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { reviewAuthorApplication } from './actions';

export const dynamic = 'force-dynamic';

export default async function AuthorApplications({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string; tab?: string }>;
}) {
  const params = await searchParams;
  const activeTab = params.tab === 'reviewed' ? 'reviewed' : 'pending';
  const supabase = await createClient();

  const { data: applications, error } = await supabase
    .from('author_applications')
    .select('id,user_id,pen_name,biography,portfolio_url,status,review_note,reviewed_at,created_at')
    .order('created_at', { ascending: false })
    .limit(150);

  const allApps = applications ?? [];
  const pendingApps = allApps
    .filter((a) => a.status === 'pending')
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const reviewedApps = allApps.filter((a) => a.status !== 'pending');
  const visible = activeTab === 'reviewed' ? reviewedApps : pendingApps;

  const isSafeExternalUrl = (url: string | null) => {
    if (!url) return false;
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  };

  return (
    <>
      <div className="console-hero">
        <div>
          <p className="eyebrow">CREATOR ONBOARDING</p>
          <h1>Author Applications</h1>
          <p>
            {pendingApps.length} pending verification · {reviewedApps.length} reviewed records
          </p>
        </div>
      </div>

      {params.error && (
        <p className="alert" role="alert">
          {params.error}
        </p>
      )}
      {params.message && (
        <p className="notice" role="status">
          {params.message}
        </p>
      )}

      <nav className="tabs-bar" aria-label="Application status tabs">
        <Link href="/admin/authors" className={activeTab === 'pending' ? 'is-active' : ''}>
          Pending queue ({pendingApps.length})
        </Link>
        <Link href="/admin/authors?tab=reviewed" className={activeTab === 'reviewed' ? 'is-active' : ''}>
          Reviewed history ({reviewedApps.length})
        </Link>
      </nav>

      {error ? (
        <p className="alert" role="alert">
          Applications could not be loaded.
        </p>
      ) : !visible.length ? (
        <div className="empty-state">
          <UserCheck className="ico-lg" style={{ margin: '0 auto 10px', opacity: 0.6 }} />
          <h2>{activeTab === 'pending' ? 'Queue is clear' : 'No reviewed history yet'}</h2>
          <p>
            {activeTab === 'pending'
              ? 'No creator applications are waiting for verification right now.'
              : 'Approved and rejected applications will appear here after moderation.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          {visible.map((application) => (
            <article className="panel" key={application.id}>
              <div className="panel-head" style={{ marginBottom: 10 }}>
                <div>
                  <h2 style={{ fontSize: '1.25rem' }}>{application.pen_name}</h2>
                  <p className="muted" style={{ margin: '2px 0 0', fontSize: 13 }}>
                    Submitted {new Date(application.created_at).toLocaleDateString('en-PH', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                    {application.reviewed_at &&
                      ` · Reviewed ${new Date(application.reviewed_at).toLocaleDateString('en-PH', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}`}
                  </p>
                </div>
                <span className={`pill pill-${application.status}`}>{application.status}</span>
              </div>

              {application.biography && (
                <p style={{ margin: '0 0 12px', color: 'var(--lx-ink-soft)', whiteSpace: 'pre-line' }}>
                  {application.biography}
                </p>
              )}

              {isSafeExternalUrl(application.portfolio_url) && (
                <p style={{ margin: '0 0 14px' }}>
                  <a
                    href={application.portfolio_url!}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-sm btn-ghost"
                  >
                    View portfolio <ExternalLink className="ico-sm" />
                  </a>
                </p>
              )}

              {application.review_note && application.status !== 'pending' && (
                <p className="muted" style={{ margin: '0 0 6px', fontSize: 13 }}>
                  <strong>Review note:</strong> {application.review_note}
                </p>
              )}

              {application.status === 'pending' && (
                <form action={reviewAuthorApplication.bind(null, 'approved')} className="auth-form" style={{ marginTop: 12 }}>
                  <input type="hidden" name="id" value={application.id} />
                  <label>
                    Editorial feedback (optional)
                    <textarea
                      name="review_note"
                      rows={2}
                      maxLength={2000}
                      placeholder="Welcome notes or requested portfolio revisions..."
                    />
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    <button className="btn btn-sm" type="submit" formAction={reviewAuthorApplication.bind(null, 'approved')}>
                      Approve creator access
                    </button>
                    <button className="btn btn-sm btn-ghost" type="submit" formAction={reviewAuthorApplication.bind(null, 'rejected')}>
                      Request changes / reject
                    </button>
                  </div>
                </form>
              )}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
