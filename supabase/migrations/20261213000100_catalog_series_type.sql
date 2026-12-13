-- Catalog compatibility and published-content visibility.
-- The series_type column already exists on some databases; this is safe to apply repeatedly.
alter table public.manga_series
  add column if not exists series_type text not null default 'manga'
  check (series_type in ('manga','light_novel'));

create index if not exists manga_series_type_status_created_idx
  on public.manga_series(series_type, publication_status, created_at desc);

-- Only chapters belonging to published series are visible to readers.
drop policy if exists "public read published chapters" on public.chapters;
create policy "public read published chapters" on public.chapters
  for select to anon, authenticated
  using (
    (status = 'published' and exists (
      select 1 from public.manga_series s
      where s.id = chapters.series_id and s.publication_status = 'published'
    ))
    or exists (
      select 1 from public.manga_series s
      where s.id = chapters.series_id and s.creator_id = auth.uid()
    )
  );

-- Novel chapter content may contain paid material: public access is limited to free chapters.
drop policy if exists "public read published novels" on public.novel_chapters;
drop policy if exists "public read free published novels" on public.novel_chapters;
create policy "public read free published novels" on public.novel_chapters
  for select to anon, authenticated
  using (
    (status = 'published' and access_type = 'free' and exists (
      select 1 from public.manga_series s
      where s.id = novel_chapters.series_id and s.publication_status = 'published'
    ))
    or exists (
      select 1 from public.manga_series s
      where s.id = novel_chapters.series_id and s.creator_id = auth.uid()
    )
  );
