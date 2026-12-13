'use client';

import Link from 'next/link';

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="card" style={{ maxWidth: 480, margin: '48px auto' }} role="alert">
      <p className="eyebrow">UNEXPECTED ERROR</p>
      <h1>Something went wrong</h1>
      <p className="muted">We could not load this page right now. Please try again.</p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button className="btn" type="button" onClick={reset}>
          Try again
        </button>
        <Link className="btn btn-ghost" href="/">
          Return home
        </Link>
      </div>
    </section>
  );
}
