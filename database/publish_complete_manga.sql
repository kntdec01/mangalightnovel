create or replace function public.publish_complete_manga(p_series_id bigint) returns void language plpgsql security invoker set search_path='' as $$
declare s public.manga_series%rowtype;
begin
select * into s from public.manga_series where id=p_series_id for update;
if not found or auth.uid() is null or not (coalesce(public.is_active_admin(),false) or (s.creator_id=auth.uid() and exists(select 1 from public.profiles where id=auth.uid() and role='author' and status='active'))) then raise exception 'Not authorized'; end if;
if s.series_type<>'manga' or s.publication_status not in ('draft','pending','approved','published') then raise exception 'Invalid publication status'; end if;
if s.cover_path is null or not exists(select 1 from storage.objects where bucket_id='loxada-covers' and name=s.cover_path) then raise exception 'Missing stored cover'; end if;
if not exists(select 1 from public.chapters where series_id=s.id and status in ('draft','pending','approved','published')) then raise exception 'No chapters'; end if;
if exists(select 1 from public.chapters c where c.series_id=s.id and c.status in ('draft','pending','approved','published') and (not exists(select 1 from public.chapter_pages p where p.chapter_id=c.id) or exists(select 1 from public.chapter_pages p where p.chapter_id=c.id and not exists(select 1 from storage.objects o where o.bucket_id='loxada-pages' and o.name=p.image_path)))) then raise exception 'Missing stored chapter pages'; end if;
update public.chapters set status='published',release_at=coalesce(release_at,now()) where series_id=s.id and status in ('draft','pending','approved');
update public.manga_series set publication_status='published',updated_at=now() where id=s.id;
if not exists(select 1 from public.manga_series where id=s.id and publication_status='published') or exists(select 1 from public.chapters where series_id=s.id and status in ('draft','pending','approved')) then raise exception 'Publication not permitted'; end if;
end $$;
revoke all on function public.publish_complete_manga(bigint) from public,anon;
grant execute on function public.publish_complete_manga(bigint) to authenticated;