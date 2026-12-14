create or replace function public.author_unpublish_manga(p_series bigint)
returns void language plpgsql security definer set search_path='' as $$
declare s public.manga_series%rowtype;
begin
 if auth.uid() is null or p_series is null then raise exception 'Sign in required'; end if;
 select * into s from public.manga_series where id=p_series for update;
 if not found or s.creator_id <> auth.uid() or s.series_type <> 'manga' or s.publication_status <> 'published'
    or not exists(select 1 from public.profiles where id=auth.uid() and role='author' and status='active')
 then raise exception 'Only your own published manga can be unpublished'; end if;
 if exists(select 1 from public.user_library l join public.chapters c on c.id=l.chapter_id where c.series_id=s.id)
    or exists(select 1 from public.order_items oi join public.products p on p.id=oi.product_id where p.manga_series_id=s.id)
 then raise exception 'Manga has purchased access or order history. Contact an administrator before unpublishing'; end if;
 update public.products set status='draft',updated_at=now() where manga_series_id=s.id and status='active';
 update public.manga_series set publication_status='draft',updated_at=now() where id=s.id;
end $$;
revoke all on function public.author_unpublish_manga(bigint) from public,anon;
grant execute on function public.author_unpublish_manga(bigint) to authenticated;