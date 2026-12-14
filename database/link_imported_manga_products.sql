alter table public.products add column if not exists manga_series_id bigint unique references public.manga_series(id) on delete set null;
create or replace function public.sync_imported_product(p_series bigint,p_active boolean) returns bigint language plpgsql security definer set search_path='' as $$
declare s public.manga_series%rowtype; pid bigint;
begin
select * into strict s from public.manga_series where id=p_series for update;
if auth.uid() is null or not (coalesce(public.is_active_admin(),false) or (s.creator_id=auth.uid() and exists(select 1 from public.profiles where id=auth.uid() and role='author' and status='active'))) then raise exception 'Not authorized';end if;
if s.series_type<>'manga' or s.cover_path is null or not exists(select 1 from storage.objects where bucket_id='loxada-covers' and name=s.cover_path) or not exists(select 1 from public.chapters where series_id=s.id) or exists(select 1 from public.chapters c where c.series_id=s.id and (not exists(select 1 from public.chapter_pages where chapter_id=c.id) or exists(select 1 from public.chapter_pages p where p.chapter_id=c.id and not exists(select 1 from storage.objects o where o.bucket_id='loxada-pages' and o.name=regexp_replace(p.image_path,'^loxada-pages/',''))))) then raise exception 'Import incomplete';end if;
insert into public.products(manga_series_id,sku,slug,title,format,genre,synopsis,cover_path,status) values(s.id,'MANGA-IMPORT-'||s.id,'imported-manga-'||s.id,s.title,'Manga',s.genre,s.synopsis,s.cover_path,case when p_active then 'active' else 'draft' end)
on conflict(manga_series_id) do update set title=excluded.title,genre=excluded.genre,synopsis=excluded.synopsis,cover_path=excluded.cover_path,status=excluded.status,updated_at=now() returning id into pid;
insert into public.product_chapters(product_id,chapter_id) select pid,id from public.chapters where series_id=s.id on conflict do nothing;
return pid;
end $$;
create or replace function public.linked_product_visibility() returns trigger language plpgsql security definer set search_path='' as $$
begin
if tg_op='DELETE' then if old.manga_series_id is not null then update public.manga_series set publication_status='draft',updated_at=now() where id=old.manga_series_id;end if;return old;end if;
if new.manga_series_id is null then return new;end if;
if new.status='active' then
if not exists(select 1 from public.chapters where series_id=new.manga_series_id) or exists(select 1 from public.chapters c where c.series_id=new.manga_series_id and (not exists(select 1 from public.chapter_pages where chapter_id=c.id) or exists(select 1 from public.chapter_pages p where p.chapter_id=c.id and not exists(select 1 from storage.objects o where o.bucket_id='loxada-pages' and o.name=regexp_replace(p.image_path,'^loxada-pages/',''))))) then raise exception 'Cannot activate incomplete manga';end if;
update public.chapters set status='published',release_at=coalesce(release_at,now()) where series_id=new.manga_series_id and status in ('draft','pending','approved');
end if;
update public.manga_series set title=new.title,genre=new.genre,synopsis=new.synopsis,cover_path=new.cover_path,publication_status=case when new.status='active' then 'published' else 'draft' end,updated_at=now() where id=new.manga_series_id;
return new;
end $$;
create trigger linked_product_visibility after insert or update of status,title,genre,synopsis,cover_path or delete on public.products for each row execute function public.linked_product_visibility();
revoke all on function public.sync_imported_product(bigint,boolean),public.linked_product_visibility() from public,anon;
grant execute on function public.sync_imported_product(bigint,boolean) to authenticated;
insert into public.products(manga_series_id,sku,slug,title,format,genre,synopsis,cover_path,status) select id,'MANGA-IMPORT-'||id,'imported-manga-'||id,title,'Manga',genre,synopsis,cover_path,case when publication_status='published' then 'active' else 'draft' end from public.manga_series where id in (5,47,48,49,50) on conflict(manga_series_id) do nothing;
insert into public.product_chapters(product_id,chapter_id) select p.id,c.id from public.products p join public.chapters c on c.series_id=p.manga_series_id on conflict do nothing;