create or replace function public.import_existing_manga(p_series bigint,p_mode text,p_cover text,p_chapters jsonb,p_publish boolean) returns void language plpgsql security definer set search_path='' as $$
declare s public.manga_series%rowtype; c jsonb; pg jsonb; cid bigint; n integer; prefix text;
begin
if auth.uid() is null or p_mode not in ('replace','append') then raise exception 'Invalid import';end if;
select * into strict s from public.manga_series where id=p_series for update;
if s.series_type<>'manga' or not (coalesce(public.is_active_admin(),false) or (s.creator_id=auth.uid() and s.publication_status in ('draft','published') and exists(select 1 from public.profiles where id=auth.uid() and role='author' and status='active'))) then raise exception 'Not authorized';end if;
prefix:='bulk-import/'||auth.uid()||'/';
if jsonb_typeof(p_chapters)<>'array' or jsonb_array_length(p_chapters)=0 then raise exception 'No chapters';end if;
if p_cover is not null and (left(p_cover,length(prefix))<>prefix or not exists(select 1 from storage.objects where bucket_id='loxada-covers' and name=p_cover)) then raise exception 'Invalid cover';end if;
for c in select value from jsonb_array_elements(p_chapters) loop
select id into cid from public.chapters where series_id=s.id and chapter_number=(c->>'number')::numeric;
if cid is not null and p_mode='append' then continue;end if;
if jsonb_typeof(c->'pages')<>'array' or jsonb_array_length(c->'pages')=0 then raise exception 'Empty chapter';end if;
if cid is null then insert into public.chapters(series_id,chapter_number,title,access_type,status,release_at) values(s.id,(c->>'number')::numeric,c->>'title','free',case when p_publish and s.publication_status in ('draft','published') then 'published' else 'draft' end,case when p_publish then now() else null end) returning id into cid;
else delete from public.chapter_pages where chapter_id=cid;end if;
n:=0;
for pg in select value from jsonb_array_elements(c->'pages') loop
if left(pg#>>'{}',length(prefix))<>prefix or not exists(select 1 from storage.objects where bucket_id='loxada-pages' and name=pg#>>'{}') then raise exception 'Missing uploaded page';end if;
n:=n+1;insert into public.chapter_pages(chapter_id,page_number,image_path) values(cid,n,pg#>>'{}');
end loop;
end loop;
if p_mode='replace' or s.cover_path is null then update public.manga_series set cover_path=coalesce(p_cover,cover_path),updated_at=now() where id=s.id;end if;
end $$;
revoke all on function public.import_existing_manga(bigint,text,text,jsonb,boolean) from public,anon;
grant execute on function public.import_existing_manga(bigint,text,text,jsonb,boolean) to authenticated;