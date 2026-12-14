-- Phase 1: Security hardening for SECURITY DEFINER RPCs and function search_path/grants.
-- Note: Payment/checkout function bodies (checkout_order, place_cod_order, confirm_order_payment) are NOT modified.

create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
      and p.status = 'active'
  );
$$;

create or replace function public.is_active_customer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'customer'
      and p.status = 'active'
  );
$$;

create or replace function public.advance_order(p_id bigint, p_next text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_allowed boolean;
begin
  if not public.is_active_admin() then
    raise exception 'forbidden';
  end if;

  select * into v_order from public.orders where id = p_id for update;
  if v_order.id is null then raise exception 'Order not found'; end if;

  v_allowed := (v_order.order_status = 'placed' and p_next in ('processing', 'cancelled'))
    or (v_order.order_status = 'processing' and p_next in ('packed', 'cancelled'))
    or (v_order.order_status = 'packed' and p_next in ('shipped', 'cancelled'))
    or (v_order.order_status = 'shipped' and p_next = 'delivered');
  if not v_allowed then raise exception 'Invalid order transition'; end if;

  if p_next = 'cancelled' then
    insert into public.inventory_movements(product_id, movement_type, quantity_change, unit_cost, reference, note, created_by)
    select oi.product_id, 'return', oi.quantity, oi.unit_cost, v_order.order_number, 'Order cancelled, stock restored', auth.uid()
    from public.order_items oi
    where oi.order_id = v_order.id and oi.edition = 'physical';

    update public.products p
    set stock = p.stock + oi.quantity, updated_at = now()
    from public.order_items oi
    where oi.order_id = v_order.id and oi.edition = 'physical' and p.id = oi.product_id;

    update public.orders
    set order_status = 'cancelled',
        payment_status = case when payment_status = 'paid' then 'refunded' else payment_status end,
        updated_at = now()
    where id = v_order.id;
  else
    update public.orders
    set order_status = p_next,
        payment_status = case
          when p_next = 'delivered' and payment_method = 'COD' then 'paid'
          else payment_status
        end,
        updated_at = now()
    where id = v_order.id;
  end if;

  insert into public.order_events(order_id, event, note, created_by)
  values (v_order.id, p_next, 'Status updated to ' || p_next, auth.uid());
end;
$$;

create or replace function public.review_author_application(
  p_application_id bigint,
  p_decision text,
  p_review_note text default ''::text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_application public.author_applications%rowtype;
begin
  if not public.is_active_admin() then
    raise exception 'forbidden';
  end if;
  if p_decision not in ('approved', 'rejected') then
    raise exception 'Invalid application decision';
  end if;
  if length(btrim(coalesce(p_review_note, ''))) > 2000 then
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
      review_note = nullif(btrim(coalesce(p_review_note, '')), ''),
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

create or replace function public.review_chapter(
  p_kind text,
  p_chapter_id bigint,
  p_decision text,
  p_review_note text default ''::text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_active_admin() then
    raise exception 'forbidden';
  end if;
  if p_kind not in ('manga', 'light_novel') then
    raise exception 'Invalid chapter type';
  end if;
  if p_decision not in ('published', 'rejected') then
    raise exception 'Invalid chapter decision';
  end if;

  if p_kind = 'manga' then
    update public.chapters
    set status = p_decision,
        review_note = nullif(btrim(coalesce(p_review_note, '')), '')
    where id = p_chapter_id;
    if not found then raise exception 'Chapter not found'; end if;
  else
    update public.novel_chapters
    set status = p_decision,
        review_note = nullif(btrim(coalesce(p_review_note, '')), '')
    where id = p_chapter_id;
    if not found then raise exception 'Novel chapter not found'; end if;
  end if;
end;
$$;

create or replace function public.review_series(
  p_series_id bigint,
  p_decision text,
  p_review_note text default ''::text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_series public.manga_series%rowtype;
begin
  if not public.is_active_admin() then
    raise exception 'forbidden';
  end if;
  if p_decision not in ('published', 'rejected', 'unpublished') then
    raise exception 'Invalid series decision';
  end if;

  select * into v_series from public.manga_series where id = p_series_id for update;
  if v_series.id is null then raise exception 'Series not found'; end if;

  update public.manga_series
  set publication_status = p_decision,
      review_note = nullif(btrim(coalesce(p_review_note, '')), ''),
      approved_by = case when p_decision = 'published' then auth.uid() else approved_by end,
      approved_at = case when p_decision = 'published' then now() else approved_at end,
      updated_at = now()
  where id = v_series.id;
end;
$$;

-- Keep payment/checkout & auth trigger function bodies untouched; normalize search_path and grants.
alter function public.handle_new_user() set search_path = public;
alter function public.confirm_order_payment(bigint) set search_path = public;
alter function public.checkout_order(text, text, text, text) set search_path = public;
alter function public.place_cod_order(text, text, text) set search_path = public;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.place_cod_order(text, text, text) from public, anon, authenticated;

revoke all on function public.is_active_admin() from public, anon;
grant execute on function public.is_active_admin() to authenticated;

revoke all on function public.is_active_customer() from public, anon;
grant execute on function public.is_active_customer() to authenticated;

revoke all on function public.advance_order(bigint, text) from public, anon;
grant execute on function public.advance_order(bigint, text) to authenticated;

revoke all on function public.review_author_application(bigint, text, text) from public, anon;
grant execute on function public.review_author_application(bigint, text, text) to authenticated;

revoke all on function public.review_chapter(text, bigint, text, text) from public, anon;
grant execute on function public.review_chapter(text, bigint, text, text) to authenticated;

revoke all on function public.review_series(bigint, text, text) from public, anon;
grant execute on function public.review_series(bigint, text, text) to authenticated;

revoke all on function public.confirm_order_payment(bigint) from public, anon;
grant execute on function public.confirm_order_payment(bigint) to authenticated;

revoke all on function public.checkout_order(text, text, text, text) from public, anon;
grant execute on function public.checkout_order(text, text, text, text) to authenticated;
