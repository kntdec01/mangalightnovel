create or replace function public.author_replace_page(
 p_series bigint,p_chapter bigint,p_page bigint,p_path text
) returns void language plpgsql security definer set search_path='' as $$
declare v_owner uuid; v_chapter_status text;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if p_series is null or p_chapter is null or p_page is null or p_path is null then raise exception 'Invalid page replacement'; end if;
 select s.creator_id,c.status into v_owner,v_chapter_status
 from public.manga_series s join public.chapters c on c.series_id=s.id
 join public.profiles pr on pr.id=s.creator_id
 where s.id=p_series and c.id=p_chapter and s.series_type='manga'
 and s.publication_status in ('draft','published') and c.status in ('draft','published')
 and pr.role='author' and pr.status='active'
 for update of c;
 if v_owner is distinct from auth.uid() then raise exception 'Not authorized for this chapter'; end if;
 if left(p_path,length('series-'||p_series||'/chapter-'||p_chapter||'/')) <> 'series-'||p_series||'/chapter-'||p_chapter||'/' 
   or p_path like '%..%' or length(p_path)>500 then raise exception 'Invalid page path'; end if;
 if not exists(select 1 from storage.objects where bucket_id='loxada-pages' and name=p_path) then raise exception 'Image not uploaded'; end if;
 update public.chapter_pages set image_path=p_path where id=p_page and chapter_id=p_chapter;
 if not found then raise exception 'Page not found'; end if;
end $$;
revoke all on function public.author_replace_page(bigint,bigint,bigint,text) from public,anon;
grant execute on function public.author_replace_page(bigint,bigint,bigint,text) to authenticated;