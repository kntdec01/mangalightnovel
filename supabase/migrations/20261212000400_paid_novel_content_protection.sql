-- Paid novel bodies must be served only after an entitlement check on the server.
drop policy if exists "public read published novels" on public.novel_chapters;
create policy "public read free published novels" on public.novel_chapters
for select to anon, authenticated
using (
  (status='published' and access_type='free')
  or exists(select 1 from public.manga_series s where s.id=series_id and s.creator_id=(select auth.uid()))
);
-- Paid novel content should be retrieved by a trusted server route after checking
-- novel_library / purchase entitlements; do not expose a service key to the browser.
