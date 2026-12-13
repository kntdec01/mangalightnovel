create or replace function public.review_author_application(
  p_application_id bigint,
  p_decision text,
  p_review_note text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_application public.author_applications%rowtype;
begin
  if not public.is_active_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_decision not in ('approved','rejected') then
    raise exception 'Invalid application decision';
  end if;
  if length(btrim(coalesce(p_review_note,''))) > 2000 then
    raise exception 'Review feedback is too long';
  end if;

  select * into v_application
  from public.author_applications
  where id = p_application_id and status = 'pending'
  for update;
  if v_application.id is null then
    raise exception 'Pending application not found';
  end if;

  if p_decision = 'approved' and not exists (
    select 1 from public.profiles
    where id = v_application.user_id and status = 'active'
  ) then
    raise exception 'Applicant account is not active';
  end if;

  update public.author_applications
  set status = p_decision,
      review_note = nullif(btrim(coalesce(p_review_note,'')),''),
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = v_application.id;

  if p_decision = 'approved' then
    update public.profiles
    set role = 'author',
        pen_name = v_application.pen_name,
        bio = v_application.biography,
        updated_at = now()
    where id = v_application.user_id and status = 'active';
  end if;
end;
$$;

revoke all on function public.review_author_application(bigint,text,text) from public, anon;
grant execute on function public.review_author_application(bigint,text,text) to authenticated;
