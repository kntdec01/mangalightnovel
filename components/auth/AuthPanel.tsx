import Link from 'next/link';

export default function AuthPanel({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return <section className="auth-layout">
    <aside className="auth-story" aria-label="Loxada Books">
      <Link href="/" className="auth-story-brand">LOXADA <span>BOOKS</span></Link>
      <div className="auth-story-copy">
        <p className="auth-story-kicker">A home for adventurous readers</p>
        <h2>Stories worth discovering.</h2>
        <p>Find your next favorite manga or light novel, follow a series, and keep your place in every story.</p>
      </div>
      <div className="auth-cover-stack" aria-hidden="true">
        <div className="auth-cover auth-cover-back"><span>STORIES<br />TO KEEP</span></div>
        <div className="auth-cover auth-cover-front"><small>LOXADA ORIGINAL</small><strong>Blade of<br />the Last<br />Dawn</strong><span>ADVENTURE · FANTASY</span></div>
      </div>
      <p className="auth-story-foot">Discover · Read · Collect</p>
    </aside>
    <div className="auth-form-column">
      <Link href="/" className="auth-home-link">← Back to Loxada Books</Link>
      <section className="card auth-card">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {description && <p className="auth-description">{description}</p>}
        {children}
      </section>
    </div>
  </section>;
}
