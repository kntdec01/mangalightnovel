create or replace function public.author_remove_draft_manga(p_series bigint)
returns void language plpgsql security definer set search_path='' as $$
declare s public.manga_series%rowtype;
begin
 if auth.uid() is null or p_series is null then raise exception 'Sign in required'; end if;
 select * into s from public.manga_series where id=p_series for update;
 if not found or s.creator_id <> auth.uid() or s.series_type <> 'manga' or s.publication_status <> 'draft'
    or not exists (select 1 from public.profiles p where p.id=auth.uid() and p.role='author' and p.status='active')
 then raise exception 'Only your own unpublished manga draft can be deleted'; end if;
 if exists(select 1 from public.chapters c where c.series_id=s.id and c.status='published')
    or exists(select 1 from public.novel_chapters n where n.series_id=s.id)
    or exists(select 1 from public.user_library l join public.chapters c on c.id=l.chapter_id where c.series_id=s.id)
    or exists(select 1 from public.reading_progress r where r.series_id=s.id)
    or exists(select 1 from public.series_follows f where f.series_id=s.id)
    or exists(select 1 from public.reviews r where r.series_id=s.id)
    or exists(select 1 from public.chapter_comments cc join public.chapters c on c.id=cc.chapter_id where c.series_id=s.id)
    or exists(select 1 from public.order_items oi join public.products p on p.id=oi.product_id where p.manga_series_id=s.id)
    or exists(select 1 from public.purchase_order_items pi join public.products p on p.id=pi.product_id where p.manga_series_id=s.id)
 then raise exception 'Cannot delete a draft with published chapters, purchases, reader activity, or other linked history'; end if;
 update public.products set status='archived',manga_series_id=null,updated_at=now() where manga_series_id=s.id;
 delete from public.manga_series where id=s.id;
end $$;
revoke all on function public.author_remove_draft_manga(bigint) from public,anon;
grant execute on function public.author_remove_draft_manga(bigint) to authenticated;