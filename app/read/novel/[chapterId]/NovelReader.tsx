'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Minus, Plus } from 'lucide-react';
import { saveNovelProgress, saveReaderPreferences } from '../../actions';

type ChapterOption = { id: number; chapter_number: number; title?: string | null };

export default function NovelReader({
  chapterId,
  seriesId,
  content,
  initialFontSize = 18,
  initialTheme = 'paper',
  isAuthenticated = false,
  previousHref,
  nextHref,
  backHref,
  chapters = [],
}: {
  chapterId: number;
  seriesId: number;
  content: string;
  initialFontSize?: number;
  initialTheme?: 'paper' | 'night' | 'sepia';
  isAuthenticated?: boolean;
  previousHref: string | null;
  nextHref: string | null;
  backHref: string;
  chapters?: ChapterOption[];
}) {
  const router = useRouter();
  const [fontSize, setFontSize] = useState(initialFontSize);
  const [theme, setTheme] = useState<'paper' | 'night' | 'sepia'>(initialTheme);
  const [scrollPct, setScrollPct] = useState(0);
  const [progressState, setProgressState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [preferencesState, setPreferencesState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    setProgressState('saving');
    void saveNovelProgress(chapterId, seriesId)
      .then((result) => {
        if (active) setProgressState(result.ok ? 'saved' : 'error');
      })
      .catch(() => {
        if (active) setProgressState('error');
      });
    return () => {
      active = false;
    };
  }, [chapterId, seriesId, isAuthenticated]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setScrollPct(max > 0 ? Math.min(100, Math.round((window.scrollY / max) * 100)) : 100);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function updateFont(value: number) {
    const clamped = Math.max(14, Math.min(26, value));
    setFontSize(clamped);
    void persistPreferences({ font_size: clamped });
  }

  function updateTheme(value: 'paper' | 'night' | 'sepia') {
    setTheme(value);
    void persistPreferences({ theme: value });
  }

  async function persistPreferences(preferences: {
    font_size?: number;
    theme?: 'paper' | 'sepia' | 'night';
  }) {
    if (!isAuthenticated) return;
    setPreferencesState('saving');
    try {
      const result = await saveReaderPreferences(preferences);
      setPreferencesState(result.ok ? 'saved' : 'error');
    } catch {
      setPreferencesState('error');
    }
  }

  return (
    <section className={`novel-studio novel-${theme}`}>
      <div className="novel-progress-bar" aria-hidden="true">
        <div style={{ width: `${scrollPct}%` }} />
      </div>

      <div className="novel-tools">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Link className="btn btn-sm btn-ghost" href={backHref}>
            <ArrowLeft className="ico-sm" /> Series
          </Link>
          {chapters.length > 0 && (
            <select
              aria-label="Select chapter"
              value={chapterId}
              onChange={(e) => router.push(`/read/novel/${e.target.value}`)}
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

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => updateFont(fontSize - 1)}
            disabled={fontSize <= 14}
            aria-label="Decrease font size"
          >
            <Minus className="ico-sm" />
          </button>
          <span style={{ fontSize: 13, fontWeight: 600, minWidth: 38, textAlign: 'center' }}>
            {fontSize}px
          </span>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => updateFont(fontSize + 1)}
            disabled={fontSize >= 26}
            aria-label="Increase font size"
          >
            <Plus className="ico-sm" />
          </button>

          <select
            aria-label="Reading theme"
            value={theme}
            onChange={(event) =>
              updateTheme(event.target.value as 'paper' | 'night' | 'sepia')
            }
          >
            <option value="paper">Paper</option>
            <option value="sepia">Sepia</option>
            <option value="night">Night</option>
          </select>
        </div>
      </div>

      <article className="novel-content" style={{ fontSize: `${fontSize}px` }}>
        {content.split(/\n{2,}/).map((paragraph, index) => (
          <p key={index}>{paragraph.trim()}</p>
        ))}
      </article>

      <div className="reader-footer-nav">
        {previousHref ? (
          <Link className="btn btn-sm btn-ghost" href={previousHref}>
            <ArrowLeft className="ico-sm" /> Previous chapter
          </Link>
        ) : (
          <Link className="btn btn-sm btn-ghost" href={backHref}>
            Chapter list
          </Link>
        )}

        <span style={{ fontSize: 12.5, opacity: 0.75 }}>
          {!isAuthenticated && 'Log in as a reader to sync progress'}
          {isAuthenticated && progressState === 'saving' && 'Saving progress…'}
          {isAuthenticated && progressState === 'saved' && 'Progress synced'}
          {isAuthenticated && progressState === 'error' && 'Progress could not be saved'}
          {isAuthenticated && preferencesState === 'saving' && ' · Saving reader settings…'}
          {isAuthenticated && preferencesState === 'saved' && ' · Reader settings synced'}
          {isAuthenticated && preferencesState === 'error' && ' · Reader settings could not be saved'}
        </span>

        {nextHref ? (
          <Link className="btn btn-sm" href={nextHref}>
            Next chapter <ArrowRight className="ico-sm" />
          </Link>
        ) : (
          <Link className="btn btn-sm btn-ghost" href={backHref}>
            Finish chapter
          </Link>
        )}
      </div>
    </section>
  );
}
