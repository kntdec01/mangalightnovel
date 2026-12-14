create or replace function public.author_swap_pages(p_series bigint,p_chapter bigint,p_page bigint,p_direction integer) returns void language plpgsql security definer set search_path='' as $$
declare a public.chapter_pages%rowtype; b public.chapter_pages%rowtype; temp integer;
begin
if auth.uid() is null or p_direction not in (-1,1) or not exists(select 1 from public.manga_series s join public.profiles p on p.id=s.creator_id join public.chapters c on c.series_id=s.id where s.id=p_series and c.id=p_chapter and s.creator_id=auth.uid() and s.series_type='manga' and p.role='author' and p.status='active' and s.publication_status in ('draft','published') and c.status in ('draft','published')) then raise exception 'Not authorized'; end if;
perform id from public.chapters where id=p_chapter for update;
select * into strict a from public.chapter_pages where id=p_page and chapter_id=p_chapter;
select * into b from public.chapter_pages where chapter_id=p_chapter and page_number=a.page_number+p_direction;
if not found then return; end if;
select max(page_number)+1 into temp from public.chapter_pages where chapter_id=p_chapter;
update public.chapter_pages set page_number=temp where id=a.id;
update public.chapter_pages set page_number=a.page_number where id=b.id;
update public.chapter_pages set page_number=b.page_number where id=a.id;
end $$;
create or replace function public.author_remove_empty_manga(p_series bigint) returns void language plpgsql security definer set search_path='' as $$
begin
perform s.id from public.manga_series s join public.profiles p on p.id=s.creator_id where s.id=p_series and s.creator_id=auth.uid() and s.series_type='manga' and s.publication_status='draft' and p.role='author' and p.status='active' for update of s;
if not found then raise exception 'Not authorized'; end if;
if exists(select 1 from public.chapters where series_id=p_series) or exists(select 1 from public.novel_chapters where series_id=p_series) then raise exception 'Only empty drafts can be deleted'; end if;
delete from public.manga_series where id=p_series;
end $$;
revoke all on function public.author_swap_pages(bigint,bigint,bigint,integer),public.author_remove_empty_manga(bigint) from public,anon;
grant execute on function public.author_swap_pages(bigint,bigint,bigint,integer),public.author_remove_empty_manga(bigint) to authenticated;