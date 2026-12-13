'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { saveMangaProgress } from '../../actions';

type ReaderPage = { id: number; page_number: number; image_url: string };

export default function MangaReader({ pages, chapterId, seriesId, initialPage, backHref, canSaveProgress = false }: {
  pages: ReaderPage[];
  chapterId: number;
  seriesId: number;
  initialPage: number;
  backHref: string;
  canSaveProgress?: boolean;
}) {
  const start = Math.max(1, Math.min(initialPage, pages.length || 1));
  const [page, setPage] = useState(start);
  const [saving, startSaving] = useTransition();
  const current = pages.find((item) => item.page_number === page) ?? pages[0];

  useEffect(() => {
    if (!pages.length || !canSaveProgress) return;
    startSaving(() => { void saveMangaProgress(chapterId, seriesId, page); });
  }, [chapterId, seriesId, page, pages.length, canSaveProgress]);

  function move(next: number) {
    setPage(Math.max(1, Math.min(pages.length, next)));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <section className="reader-shell">
      <div className="reader-progress">Page {page} of {pages.length} {saving ? '· Saving progress…' : '· Progress saved to your library'}</div>
      <div className="reader-tools">
        <button type="button" onClick={() => move(page - 1)} disabled={page <= 1}>← Previous</button>
        <label>Page
          <select value={page} onChange={(event) => move(Number(event.target.value))}>
            {pages.map((item) => <option key={item.id} value={item.page_number}>{item.page_number}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => move(page + 1)} disabled={page >= pages.length}>Next →</button>
      </div>
      {current ? <div className="reader-pages">
        <img className="page-img" src={current.image_url} alt={`Manga page ${current.page_number}`} />
      </div> : <div className="empty-state"><h2>No readable pages yet</h2><p>The creator has not uploaded pages for this chapter.</p></div>}
      <div className="reader-nav">
        <Link href={backHref}>← Chapter list</Link>
        <span className="muted">Page {page} / {pages.length}</span>
        <button className="button" type="button" onClick={() => move(page + 1)} disabled={page >= pages.length}>Next page →</button>
      </div>
    </section>
  );
}
