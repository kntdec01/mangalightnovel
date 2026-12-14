create or replace function public.sync_legacy_volume_status() returns trigger language plpgsql security definer set search_path='' as $$
begin
if new.publication_status <> 'published' then
 update public.products p set status='draft',updated_at=now() where p.status='active' and p.manga_series_id is null and (exists(select 1 from public.product_chapters pc join public.chapters c on c.id=pc.chapter_id where pc.product_id=p.id and c.series_id=new.id) or exists(select 1 from public.product_novel_chapters pc join public.novel_chapters c on c.id=pc.novel_chapter_id where pc.product_id=p.id and c.series_id=new.id));
end if;
return new;
end $$;
revoke all on function public.sync_legacy_volume_status() from public,anon,authenticated;
create trigger sync_legacy_volume_status after update of publication_status on public.manga_series for each row when (old.publication_status is distinct from new.publication_status) execute function public.sync_legacy_volume_status();
-- Backfill as drafts for pricing and cover review; never expose zero-price paid content automatically.
with missing as (select s.* from public.manga_series s where s.publication_status='published' and not exists(select 1 from public.products p where p.manga_series_id=s.id) and not exists(select 1 from public.product_chapters p join public.chapters c on c.id=p.chapter_id where c.series_id=s.id) and not exists(select 1 from public.product_novel_chapters p join public.novel_chapters c on c.id=p.novel_chapter_id where c.series_id=s.id)), inserted as (
insert into public.products(sku,slug,title,format,genre,synopsis,cover_path,status) select 'SERIES-'||id,'series-product-'||id,title,case when series_type='manga' then 'Manga' else 'Light Novel' end,genre,synopsis,cover_path,'draft' from missing returning id,sku)
insert into public.product_chapters(product_id,chapter_id) select p.id,c.id from inserted p join public.chapters c on p.sku='SERIES-'||c.series_id where c.status='published' on conflict do nothing;
insert into public.product_novel_chapters(product_id,novel_chapter_id) select p.id,c.id from public.products p join public.novel_chapters c on p.sku='SERIES-'||c.series_id where p.manga_series_id is null and c.status='published' on conflict do nothing;