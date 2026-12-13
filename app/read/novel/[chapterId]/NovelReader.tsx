'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { saveNovelProgress, saveReaderPreferences } from '../../actions';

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
}) {
  const [fontSize, setFontSize] = useState(initialFontSize);
  const [theme, setTheme] = useState<'paper' | 'night' | 'sepia'>(initialTheme);
  const [saving, startSaving] = useTransition();

  useEffect(() => {
    if (!isAuthenticated) return;
    startSaving(() => {
      void saveNovelProgress(chapterId, seriesId);
    });
  }, [chapterId, seriesId, isAuthenticated]);

  function updateFont(value: number) {
    setFontSize(value);
    if (isAuthenticated) {
      startSaving(() => {
        void saveReaderPreferences(value, theme);
      });
    }
  }

  function updateTheme(value: 'paper' | 'night' | 'sepia') {
    setTheme(value);
    if (isAuthenticated) {
      startSaving(() => {
        void saveReaderPreferences(fontSize, value);
      });
    }
  }

  return (
    <section className={`novel-reader novel-${theme}`}>
      <div className="reader-tools">
        <label>Text size
          <input type="range" min="14" max="26" value={fontSize} onChange={(event) => updateFont(Number(event.target.value))} />
          <span>{fontSize}px</span>
        </label>
        <label>Reading theme
          <select value={theme} onChange={(event) => updateTheme(event.target.value as 'paper' | 'night' | 'sepia')}>
            <option value="paper">Paper</option>
            <option value="sepia">Sepia</option>
            <option value="night">Night</option>
          </select>
        </label>
      </div>
      <article className="novel-content" style={{ fontSize: `${fontSize}px` }}>
        {content.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph.trim()}</p>)}
      </article>
      <div className="reader-nav">
        {previousHref ? <Link href={previousHref}>← Previous chapter</Link> : <span />}
        <Link href={backHref}>Chapter list</Link>
        {nextHref ? <Link className="primary" href={nextHref}>Next chapter →</Link> : <span />}
      </div>
      <p className="reader-progress">
        {isAuthenticated
          ? (saving ? 'Saving reading progress…' : 'Reading progress and preferences are saved to your account.')
          : 'Log in to save your reading progress and reader preferences across devices.'}
      </p>
    </section>
  );
}
