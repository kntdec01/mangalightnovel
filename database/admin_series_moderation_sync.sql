create or replace function public.review_series(p_series_id bigint,p_decision text,p_review_note text default '') returns void language plpgsql security definer set search_path='' as $$
declare s public.manga_series%rowtype;
begin
if not public.is_active_admin() then raise exception 'Administrator access required'; end if;
if p_decision is null or p_decision not in ('published','rejected','unpublished') then raise exception 'Invalid series decision'; end if;
select * into s from public.manga_series where id=p_series_id for update;
if not found then raise exception 'Series not found'; end if;
if p_decision='published' and s.series_type='manga' then
if not exists(select 1 from public.chapters where series_id=s.id and status<>'rejected') then raise exception 'Add at least one non-rejected chapter before publishing'; end if;
if exists(select 1 from public.chapters c where c.series_id=s.id and c.status<>'rejected' and (not exists(select 1 from public.chapter_pages p where p.chapter_id=c.id) or exists(select 1 from public.chapter_pages p where p.chapter_id=c.id and not exists(select 1 from storage.objects o where o.bucket_id='loxada-pages' and o.name=regexp_replace(p.image_path,'^loxada-pages/',''))))) then raise exception 'Manga has missing chapter pages'; end if;
update public.chapters set status='published',release_at=coalesce(release_at,now()) where series_id=s.id and status in ('draft','pending','approved');
end if;
if p_decision='published' then
update public.products set status='active' where manga_series_id=s.id and status='draft';
else
update public.products set status='draft' where manga_series_id=s.id and status='active';
end if;
update public.manga_series set publication_status=p_decision,review_note=nullif(btrim(coalesce(p_review_note,'')),''),approved_by=case when p_decision='published' then auth.uid() else approved_by end,approved_at=case when p_decision='published' then now() else approved_at end,updated_at=now() where id=s.id;
end; $$;
revoke execute on function public.review_series(bigint,text,text) from public,anon;
grant execute on function public.review_series(bigint,text,text) to authenticated;