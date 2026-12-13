-- Loxada Books Storage buckets. Safe to run repeatedly.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('loxada-covers', 'loxada-covers', true, 12582912, array['image/jpeg','image/png','image/webp','image/svg+xml']),
  ('loxada-pages', 'loxada-pages', false, 12582912, array['image/jpeg','image/png','image/webp']),
  ('loxada-digital', 'loxada-digital', false, 52428800, array['application/pdf','application/epub+zip','application/zip'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Public read access for storefront artwork only.
drop policy if exists "Public can view Loxada covers" on storage.objects;
drop policy if exists "public read loxada covers" on storage.objects;
create policy "public read loxada covers" on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'loxada-covers');
