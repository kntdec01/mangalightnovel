import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import BookCover from '@/components/ui/BookCover';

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
  return (
    <section className="auth-layout">
      <aside className="auth-story" aria-label="Loxada Books">
        <Link href="/" className="auth-story-brand">
          LOXADA <span>BOOKS</span>
        </Link>

        <div className="auth-story-copy">
          <p className="eyebrow" style={{ color: '#e9c9a6' }}>
            READ · DISCOVER · COLLECT
          </p>
          <h2>Stories worth keeping.</h2>
          <p>
            Follow ongoing manga and light novels, sync your reading place across devices, and
            collect physical &amp; digital editions.
          </p>
        </div>

        <div className="hero-showcase" aria-hidden="true">
          <div className="hero-book" style={{ width: 126 }}>
            <BookCover title="Lanterns Over Kyoto" kicker="LIGHT NOVEL" subtitle="Mei Tanaka" />
          </div>
          <div className="hero-book" style={{ width: 126 }}>
            <BookCover title="Blade of the Last Dawn" kicker="MANGA" subtitle="Akira Sato" />
          </div>
        </div>
      </aside>

      <div className="auth-form-col">
        <div className="auth-card">
          <Link
            href="/"
            className="section-link"
            style={{ marginBottom: 20, display: 'inline-flex' }}
          >
            <ArrowLeft className="ico-sm" /> Back to Loxada Books
          </Link>
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          {description && <p className="muted">{description}</p>}
          {children}
        </div>
      </div>
    </section>
  );
}
