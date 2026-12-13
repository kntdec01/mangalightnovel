import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="card" style={{ maxWidth: 480, margin: '48px auto' }}>
      <p className="eyebrow">404 · PAGE NOT FOUND</p>
      <h1>This page is unavailable</h1>
      <p className="muted">The title or page may have moved or is no longer published.</p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Link className="btn" href="/">
          Return home
        </Link>
        <Link className="btn btn-ghost" href="/manga">
          Browse manga
        </Link>
      </div>
    </section>
  );
}
