create or replace function public.linked_product_visibility() returns trigger language plpgsql security definer set search_path='' as $$
declare s public.manga_series%rowtype;
begin
if pg_trigger_depth()>1 then if tg_op='DELETE' then return old; else return new; end if; end if;
if tg_op='DELETE' then
 if old.manga_series_id is not null then update public.manga_series set publication_status='draft',updated_at=now() where id=old.manga_series_id and publication_status='published'; end if; return old;
end if;
if new.manga_series_id is null then return new; end if;
select * into s from public.manga_series where id=new.manga_series_id for update;
if new.status='active' then
 if s.publication_status in ('rejected','unpublished') and not coalesce(public.is_active_admin(),false) then raise exception 'Administrator review required'; end if;
 if s.series_type='manga' then
 if not exists(select 1 from public.chapters where series_id=s.id and status<>'rejected') or exists(select 1 from public.chapters c where c.series_id=s.id and c.status<>'rejected' and (not exists(select 1 from public.chapter_pages where chapter_id=c.id) or exists(select 1 from public.chapter_pages p where p.chapter_id=c.id and not exists(select 1 from storage.objects o where o.bucket_id='loxada-pages' and o.name=regexp_replace(p.image_path,'^loxada-pages/',''))))) then raise exception 'Cannot activate incomplete manga'; end if;
 if s.publication_status<>'published' then update public.chapters set status='published',release_at=coalesce(release_at,now()) where series_id=s.id and status in ('draft','pending','approved'); end if;
 else
 if not exists(select 1 from public.novel_chapters where series_id=s.id and status='published') then raise exception 'Publish a novel chapter first'; end if;
 end if;
end if;
update public.manga_series set publication_status=case when new.status='active' then 'published' when publication_status='published' then 'draft' else publication_status end,updated_at=now() where id=s.id;
return new;
end $$;
create or replace function public.sync_series_catalog() returns trigger language plpgsql security definer set search_path='' as $$
declare pid bigint;
begin
if pg_trigger_depth()>1 then return new; end if;
if new.publication_status='published' then
 select id into pid from public.products where manga_series_id=new.id;
 if pid is null and not exists(select 1 from public.product_chapters pc join public.chapters c on c.id=pc.chapter_id where c.series_id=new.id) and not exists(select 1 from public.product_novel_chapters pc join public.novel_chapters c on c.id=pc.novel_chapter_id where c.series_id=new.id) then
 insert into public.products(manga_series_id,sku,slug,title,format,genre,synopsis,cover_path,status) values(new.id,'SERIES-'||new.id,'series-product-'||new.id,new.title,case when new.series_type='manga' then 'Manga' else 'Light Novel' end,new.genre,new.synopsis,new.cover_path,'active') returning id into pid;
 elsif pid is not null then
 update public.products set status='active',title=new.title,genre=new.genre,synopsis=new.synopsis,cover_path=new.cover_path,updated_at=now() where id=pid and status<>'archived';
 end if;
 if pid is not null then
 insert into public.product_chapters(product_id,chapter_id) select pid,id from public.chapters where series_id=new.id and status='published' on conflict do nothing;
 insert into public.product_novel_chapters(product_id,novel_chapter_id) select pid,id from public.novel_chapters where series_id=new.id and status='published' on conflict do nothing;
 end if;
else
 update public.products set status='draft',updated_at=now() where manga_series_id=new.id and status='active';
end if;
return new;
end $$;
revoke all on function public.sync_series_catalog() from public,anon,authenticated;
drop trigger if exists sync_series_catalog on public.manga_series;
create trigger sync_series_catalog after update of publication_status on public.manga_series for each row when (old.publication_status is distinct from new.publication_status) execute function public.sync_series_catalog();