-- Restrict the Auth profile bootstrap trigger function to trigger execution only.
do $$
begin
  if to_regprocedure('public.handle_new_user()') is not null then
    revoke all on function public.handle_new_user() from public;
    revoke all on function public.handle_new_user() from anon;
    revoke all on function public.handle_new_user() from authenticated;
  end if;
end $$;

-- Paid chapter artwork must never be retrievable through a public object URL.
update storage.buckets set public = false where id = 'loxada-pages';
drop policy if exists "public read loxada pages" on storage.objects;
drop policy if exists "public read pages" on storage.objects;
drop policy if exists "Public can view Loxada chapter pages" on storage.objects;
drop policy if exists "Authenticated users upload Loxada pages" on storage.objects;
drop policy if exists "Authenticated users upload Loxada covers" on storage.objects;
