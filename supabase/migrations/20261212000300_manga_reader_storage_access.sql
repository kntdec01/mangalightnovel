-- Reader storage access for Loxada Books.
-- REVIEW ONLY: this migration has NOT been applied to Supabase.
-- Apply only after reviewing and approving the storage/RLS changes.

drop policy if exists "public read pages" on public.chapter_pages;
drop policy if exists "read accessible manga pages" on public.chapter_pages;
create policy "read accessible manga pages" on public.chapter_pages
for select to anon, authenticated
using (
  exists (
    select 1
    from public.chapters c
    join public.manga_series s on s.id = c.series_id
    where c.id = chapter_pages.chapter_id
      and (
        (
          c.status = 'published'
          and s.publication_status = 'published'
          and (
            c.access_type = 'free'
            or exists (
              select 1 from public.user_library ul
              where ul.chapter_id = c.id and ul.user_id = auth.uid()
            )
          )
        )
        or s.creator_id = auth.uid()
      )
  )
);

drop policy if exists "read accessible loxada manga page objects" on storage.objects;
create policy "read accessible loxada manga page objects" on storage.objects
for select to anon, authenticated
using (
  bucket_id = 'loxada-pages'
  and exists (
    select 1
    from public.chapter_pages cp
    join public.chapters c on c.id = cp.chapter_id
    join public.manga_series s on s.id = c.series_id
    where (
      cp.image_path = storage.objects.name
      or regexp_replace(cp.image_path, '^loxada-pages/', '') = storage.objects.name
    )
      and (
        (
          c.status = 'published'
          and s.publication_status = 'published'
          and (
            c.access_type = 'free'
            or exists (
              select 1 from public.user_library ul
              where ul.chapter_id = c.id and ul.user_id = auth.uid()
            )
          )
        )
        or s.creator_id = auth.uid()
      )
  )
);
