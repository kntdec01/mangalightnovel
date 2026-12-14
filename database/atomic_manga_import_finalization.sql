create or replace function public.finalize_manga_import(p_series bigint,p_publish boolean)
returns bigint
language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or p_series is null then
  raise exception 'Invalid import session';
 end if;
 if coalesce(p_publish,false) then
  perform public.publish_complete_manga(p_series);
 end if;
 return public.sync_imported_product(p_series,coalesce(p_publish,false));
end $$;
revoke all on function public.finalize_manga_import(bigint,boolean) from public,anon;
grant execute on function public.finalize_manga_import(bigint,boolean) to authenticated;