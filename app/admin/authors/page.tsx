import { createClient } from '@/lib/supabase/server';
import { reviewAuthorApplication } from './actions';

export const dynamic = 'force-dynamic';

export default async function AuthorApplications({ searchParams }: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: applications, error } = await supabase.from('author_applications')
    .select('id,user_id,pen_name,biography,portfolio_url,created_at')
    .eq('status', 'pending').order('created_at', { ascending: true });

  return <section className="checkout-panel">
    <h1>Creator applications</h1>
    <p>Review author identity and portfolio before granting the active author role.</p>
    {params.error && <p role="alert">The application could not be reviewed. Refresh and try again.</p>}
    {params.message && <p role="status">{params.message}</p>}
    {error ? <p role="alert">Applications could not be loaded.</p> :
      !applications?.length ? <p>No applications are waiting for review.</p> :
        applications.map((application) => <article className="admin-panel" key={application.id}>
          <h2>{application.pen_name}</h2>
          <p>Submitted {new Date(application.created_at).toLocaleDateString('en-PH')}</p>
          {application.biography && <p>{application.biography}</p>}
          {application.portfolio_url && <p><a href={application.portfolio_url} target="_blank" rel="noreferrer">View portfolio</a></p>}
          <form action={reviewAuthorApplication} className="auth-form">
            <input type="hidden" name="id" value={application.id} />
            <label>Feedback<textarea name="review_note" rows={3} maxLength={2000} /></label>
            <div className="catalog-toolbar">
              <button className="button" type="submit" name="decision" value="approved">Approve application</button>
              <button className="button button-ghost" type="submit" name="decision" value="rejected">Request changes / reject</button>
            </div>
          </form>
        </article>)
    }
  </section>;
}
