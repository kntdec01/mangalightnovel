'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Columns,
  Maximize2,
  Minimize2,
  ScrollText,
} from 'lucide-react';
import { saveMangaProgress, saveReaderPreferences } from '../../actions';

type ReaderPage = { id: number; page_number: number; image_url: string };
type ChapterOption = { id: number; chapter_number: number; title: string | null };

export default function MangaReader({
  pages,
  chapterId,
  seriesId,
  initialPage,
  initialMode = 'strip',
  initialDirection = 'ltr',
  backHref,
  canSaveProgress = false,
  chapters = [],
  previousHref = null,
  nextHref = null,
}: {
  pages: ReaderPage[];
  chapterId: number;
  seriesId: number;
  initialPage: number;
  initialMode?: 'single' | 'strip';
  initialDirection?: 'ltr' | 'rtl';
  backHref: string;
  canSaveProgress?: boolean;
  chapters?: ChapterOption[];
  previousHref?: string | null;
  nextHref?: string | null;
}) {
  const router = useRouter();
  const start = Math.max(1, Math.min(initialPage, pages.length || 1));
  const [page, setPage] = useState(start);
  const [mode, setMode] = useState<'single' | 'strip'>(initialMode);
  const [direction, setDirection] = useState<'ltr' | 'rtl'>(initialDirection);
  const [fitWidth, setFitWidth] = useState(false);
  const [progressState, setProgressState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [preferencesState, setPreferencesState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const current = pages.find((item) => item.page_number === page) ?? pages[0];

  useEffect(() => {
    if (!pages.length || !canSaveProgress) return;
    let active = true;
    setProgressState('saving');
    void saveMangaProgress(chapterId, seriesId, page)
      .then((result) => {
        if (active) setProgressState(result.ok ? 'saved' : 'error');
      })
      .catch(() => {
        if (active) setProgressState('error');
      });
    return () => {
      active = false;
    };
  }, [chapterId, seriesId, page, pages.length, canSaveProgress]);

  async function persistPreferences(preferences: {
    reader_mode?: 'single' | 'long';
    direction?: 'ltr' | 'rtl';
  }) {
    if (!canSaveProgress) return;
    setPreferencesState('saving');
    try {
      const result = await saveReaderPreferences(preferences);
      setPreferencesState(result.ok ? 'saved' : 'error');
    } catch {
      setPreferencesState('error');
    }
  }

  function move(next: number) {
    setPage(Math.max(1, Math.min(pages.length, next)));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  useEffect(() => {
    if (mode !== 'single' || !pages.length) return;
    const onKey = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLSelectElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const previousKey = direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
      const nextKey = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
      if (event.key === previousKey) setPage((p) => Math.max(1, p - 1));
      if (event.key === nextKey) setPage((p) => Math.min(pages.length, p + 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [direction, mode, pages.length]);

  return (
    <section className="reader-studio-manga">
      <div className="reader-toolbar">
        <div className="reader-toolbar-group">
          <Link href={backHref} className="reader-btn">
            <ArrowLeft className="ico-sm" /> Series
          </Link>
          {chapters.length > 0 && (
            <select
              aria-label="Jump to chapter"
              value={chapterId}
              onChange={(e) => router.push(`/read/manga/${e.target.value}`)}
            >
              {chapters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  Ch. {ch.chapter_number}
                  {ch.title ? ` · ${ch.title}` : ''}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="reader-toolbar-group">
          <button
            type="button"
            className={`reader-btn ${mode === 'single' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('single');
              void persistPreferences({ reader_mode: 'single' });
            }}
          >
            <Columns className="ico-sm" /> Single Page
          </button>
          <button
            type="button"
            className={`reader-btn ${mode === 'strip' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('strip');
              void persistPreferences({ reader_mode: 'long' });
            }}
          >
            <ScrollText className="ico-sm" /> Long Strip
          </button>
          <select
            aria-label="Reading direction"
            value={direction}
            onChange={(event) => {
              const nextDirection = event.target.value === 'rtl' ? 'rtl' : 'ltr';
              setDirection(nextDirection);
              void persistPreferences({ direction: nextDirection });
            }}
          >
            <option value="ltr">Left to right</option>
            <option value="rtl">Right to left</option>
          </select>
          {mode === 'single' && (
            <button
              type="button"
              className="reader-btn"
              onClick={() => setFitWidth((v) => !v)}
              title="Toggle Fit Width / Fit Height"
            >
              {fitWidth ? <Minimize2 className="ico-sm" /> : <Maximize2 className="ico-sm" />}
              {fitWidth ? 'Fit Height' : 'Fit Width'}
            </button>
          )}
        </div>

        {mode === 'single' && pages.length > 0 && (
          <div className="reader-toolbar-group">
            <button
              type="button"
              className="reader-btn"
              onClick={() => move(page - 1)}
              disabled={page <= 1}
              aria-label="Previous page"
            >
              {direction === 'rtl' ? <ArrowRight className="ico-sm" /> : <ArrowLeft className="ico-sm" />}
            </button>
            <select
              aria-label="Jump to page"
              value={page}
              onChange={(event) => move(Number(event.target.value))}
            >
              {pages.map((item) => (
                <option key={item.id} value={item.page_number}>
                  Page {item.page_number} / {pages.length}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="reader-btn"
              onClick={() => move(page + 1)}
              disabled={page >= pages.length}
              aria-label="Next page"
            >
              {direction === 'rtl' ? <ArrowLeft className="ico-sm" /> : <ArrowRight className="ico-sm" />}
            </button>
          </div>
        )}
      </div>

      {preferencesState === 'error' && (
        <p className="alert" role="alert">
          Reader preferences could not be saved. Please try again.
        </p>
      )}

      {!pages.length ? (
        <div
          className="empty-state"
          style={{ background: '#1e1a17', borderColor: '#3a332d', color: '#c4b8ac' }}
        >
          <h2 style={{ color: '#fffdf9' }}>No readable pages yet</h2>
          <p>The creator has not uploaded pages for this chapter yet.</p>
        </div>
      ) : mode === 'strip' ? (
        <div className="manga-strip">
          {pages.map((item) => (
            <img
              key={item.id}
              src={item.image_url}
              alt={`Manga page ${item.page_number}`}
              loading="lazy"
            />
          ))}
        </div>
      ) : (
        <div className={`manga-stage-single ${fitWidth ? 'is-fit-width' : ''} ${direction === 'rtl' ? 'is-rtl' : ''}`}>
          <button
            type="button"
            className="manga-tap-prev"
            aria-label="Previous page"
            onClick={() => move(page - 1)}
            disabled={page <= 1}
          />
          {current && (
            <img src={current.image_url} alt={`Manga page ${current.page_number}`} />
          )}
          <button
            type="button"
            className="manga-tap-next"
            aria-label="Next page"
            onClick={() => move(page + 1)}
            disabled={page >= pages.length}
          />
        </div>
      )}

      <div
        className="reader-footer-nav"
        style={{ borderTopColor: '#352f2a', marginTop: 18 }}
      >
        <div style={{ display: 'flex', gap: 8 }}>
          {previousHref ? (
            <Link className="reader-btn" href={previousHref}>
              <ArrowLeft className="ico-sm" /> Previous chapter
            </Link>
          ) : (
            <Link className="reader-btn" href={backHref}>
              Chapter list
            </Link>
          )}
        </div>
        <span className="muted" style={{ fontSize: 13 }}>
          {pages.length > 0 ? `Page ${page} of ${pages.length}` : '0 pages'}
          {canSaveProgress && progressState === 'saving' ? ' · Saving progress…' : ''}
          {canSaveProgress && progressState === 'saved' ? ' · Progress synced' : ''}
          {canSaveProgress && progressState === 'error' ? ' · Progress sync failed' : ''}
          {canSaveProgress && preferencesState === 'saving' ? ' · Saving settings…' : ''}
          {canSaveProgress && preferencesState === 'saved' ? ' · Settings synced' : ''}
          {canSaveProgress && preferencesState === 'error' ? ' · Settings sync failed' : ''}
        </span>
        <div>
          {nextHref ? (
            <Link className="reader-btn is-active" href={nextHref}>
              Next chapter <ArrowRight className="ico-sm" />
            </Link>
          ) : mode === 'single' && page < pages.length ? (
            <button type="button" className="reader-btn is-active" onClick={() => move(page + 1)}>
              Next page <ArrowRight className="ico-sm" />
            </button>
          ) : (
            <Link className="reader-btn" href={backHref}>
              Back to series
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
