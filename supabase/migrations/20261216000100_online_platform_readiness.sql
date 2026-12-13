-- Online platform readiness: real orders (physical + digital), payment confirmation,
-- novel progress & entitlements, creator publishing policies, admin moderation RPCs,
-- and security/advisor hardening.

alter table public.reading_progress
  alter column chapter_id drop not null;

alter table public.reading_progress
  add column if not exists novel_chapter_id bigint references public.novel_chapters(id) on delete cascade;

alter table public.user_reader_preferences
  add column if not exists font_size smallint not null default 18 check (font_size between 14 and 26);

alter table public.user_reader_preferences
  add column if not exists theme text not null default 'paper' check (theme in ('paper','sepia','night'));

-- Indexes for new/unindexed foreign keys used by readers & commerce
create index if not exists reading_progress_novel_chapter_idx on public.reading_progress(novel_chapter_id);
create index if not exists order_items_order_id_idx on public.order_items(order_id);
create index if not exists order_events_order_id_idx on public.order_events(order_id);
create index if not exists user_library_chapter_idx on public.user_library(chapter_id);
create index if not exists novel_library_chapter_idx on public.novel_library(novel_chapter_id);

-- Separate anon/authenticated public read policies from admin ALL policies so anon never calls is_active_admin()
drop policy if exists "public read published chapters" on public.chapters;
create policy "public read published chapters" on public.chapters
  for select to anon, authenticated
  using (
    (status = 'published' and exists (
      select 1 from public.manga_series s
      where s.id = chapters.series_id and s.publication_status = 'published'
    ))
    or (
      exists (select 1 from public.manga_series s where s.id = chapters.series_id and s.creator_id = (select auth.uid()))
      and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'author' and p.status = 'active')
    )
  );

drop policy if exists "read accessible manga pages" on public.chapter_pages;
create policy "read accessible manga pages" on public.chapter_pages
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.chapters c
      join public.manga_series s on s.id = c.series_id
      where c.id = chapter_pages.chapter_id
        and (
          (c.status = 'published' and s.publication_status = 'published'
            and (c.access_type = 'free' or exists (
              select 1 from public.user_library ul where ul.chapter_id = c.id and ul.user_id = (select auth.uid())
            )))
          or (s.creator_id = (select auth.uid()) and exists (
            select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'author' and p.status = 'active'
          ))
        )
    )
  );

drop policy if exists "public read free published novels" on public.novel_chapters;
create policy "public read free published novels" on public.novel_chapters
  for select to anon, authenticated
  using (
    (
      status = 'published'
      and exists (
        select 1 from public.manga_series s
        where s.id = novel_chapters.series_id and s.publication_status = 'published'
      )
      and (
        access_type = 'free'
        or exists (
          select 1 from public.novel_library nl
          where nl.novel_chapter_id = novel_chapters.id and nl.user_id = (select auth.uid())
        )
      )
    )
    or (
      exists (select 1 from public.manga_series s where s.id = novel_chapters.series_id and s.creator_id = (select auth.uid()))
      and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'author' and p.status = 'active')
    )
  );

revoke all on function public.is_active_admin() from public, anon;
grant execute on function public.is_active_admin() to authenticated;

-- Author policies for novel chapters & manga chapter pages
drop policy if exists "authors create own draft novel chapters" on public.novel_chapters;
create policy "authors create own draft novel chapters" on public.novel_chapters
  for insert to authenticated
  with check (
    status = 'draft'
    and exists (
      select 1 from public.manga_series s
      join public.profiles p on p.id = s.creator_id
      where s.id = series_id and s.creator_id = (select auth.uid()) and p.role = 'author' and p.status = 'active'
    )
  );

drop policy if exists "authors update own draft novel chapters" on public.novel_chapters;
create policy "authors update own draft novel chapters" on public.novel_chapters
  for update to authenticated
  using (
    status in ('draft','rejected')
    and exists (
      select 1 from public.manga_series s
      join public.profiles p on p.id = s.creator_id
      where s.id = series_id and s.creator_id = (select auth.uid()) and p.role = 'author' and p.status = 'active'
    )
  )
  with check (
    status in ('draft','pending','rejected')
    and exists (
      select 1 from public.manga_series s
      join public.profiles p on p.id = s.creator_id
      where s.id = series_id and s.creator_id = (select auth.uid()) and p.role = 'author' and p.status = 'active'
    )
  );

drop policy if exists "authors manage own draft chapter pages" on public.chapter_pages;
create policy "authors manage own draft chapter pages" on public.chapter_pages
  for all to authenticated
  using (
    exists (
      select 1 from public.chapters c
      join public.manga_series s on s.id = c.series_id
      join public.profiles p on p.id = s.creator_id
      where c.id = chapter_pages.chapter_id
        and c.status in ('draft','rejected')
        and s.creator_id = (select auth.uid())
        and p.role = 'author'
        and p.status = 'active'
    )
  )
  with check (
    exists (
      select 1 from public.chapters c
      join public.manga_series s on s.id = c.series_id
      join public.profiles p on p.id = s.creator_id
      where c.id = chapter_pages.chapter_id
        and c.status in ('draft','rejected')
        and s.creator_id = (select auth.uid())
        and p.role = 'author'
        and p.status = 'active'
    )
  );

drop policy if exists "users read own order events" on public.order_events;
create policy "users read own order events" on public.order_events
  for select to authenticated
  using (
    exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
  );

drop policy if exists "active admin manages series_views" on public.series_views;
create policy "active admin manages series_views" on public.series_views
  for all to authenticated
  using (public.is_active_admin())
  with check (public.is_active_admin());

grant select, insert, update on public.novel_chapters to authenticated;
grant select, insert, update, delete on public.chapter_pages to authenticated;

-- Atomic real order checkout (supports physical & digital editions)
create or replace function public.checkout_order(
  p_recipient text,
  p_phone text,
  p_address text,
  p_method text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_order_id bigint;
  v_order_number text;
  v_subtotal numeric(12,2) := 0;
  v_item record;
  v_product record;
  v_payment_status text;
  v_unit_price numeric(12,2);
  v_unit_cost numeric(12,2);
  v_has_digital boolean := false;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.profiles where id = v_user and status = 'active') then
    raise exception 'Account is not active';
  end if;
  if btrim(coalesce(p_recipient,'')) = '' or btrim(coalesce(p_phone,'')) = '' or btrim(coalesce(p_address,'')) = '' then
    raise exception 'Recipient, phone and address are required';
  end if;
  if p_method not in ('GCash','Maya','Card','COD') then
    raise exception 'Invalid payment method';
  end if;

  v_payment_status := case when p_method='COD' then 'awaiting_cod' else 'pending' end;
  v_order_number := 'ORD-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  perform pg_advisory_xact_lock(hashtext(v_user::text));

  insert into public.orders(order_number,user_id,subtotal,shipping_fee,total,payment_method,payment_status,order_status,recipient,phone,shipping_address)
  values(v_order_number,v_user,0,0,0,p_method,v_payment_status,'placed',left(btrim(p_recipient),100),left(btrim(p_phone),30),left(btrim(p_address),500))
  returning id into v_order_id;

  for v_item in
    select c.id,c.product_id,c.quantity,c.edition
    from public.cart_items c
    where c.user_id=v_user
    order by c.id
  loop
    select id,title,price,digital_price,acquisition_cost,stock,status
    into v_product
    from public.products
    where id=v_item.product_id
      and status='active'
    for update;

    if v_product.id is null then raise exception 'Cart contains an unavailable product'; end if;
    if v_item.edition = 'digital' then
      v_has_digital := true;
    end if;
    if p_method = 'COD' and v_has_digital then
      raise exception 'Cash on delivery is only available for physical items';
    end if;
    if v_item.quantity < 1 or v_item.quantity > 50 then raise exception 'Invalid cart quantity'; end if;
    if v_item.edition = 'physical' and v_product.stock < v_item.quantity then
      raise exception 'Insufficient stock';
    end if;

    v_unit_price := case
      when v_item.edition = 'digital' and v_product.digital_price > 0 then v_product.digital_price
      else v_product.price
    end;
    v_unit_cost := case
      when v_product.acquisition_cost > 0 then v_product.acquisition_cost
      else round(v_unit_price * 0.55, 2)
    end;

    insert into public.order_items(order_id,product_id,title_snapshot,quantity,unit_price,unit_cost,edition)
    values(v_order_id,v_product.id,v_product.title,v_item.quantity,v_unit_price,v_unit_cost,v_item.edition);

    if v_item.edition = 'physical' then
      update public.products set stock=stock-v_item.quantity,updated_at=now() where id=v_product.id;
      insert into public.inventory_movements(product_id,movement_type,quantity_change,unit_cost,reference,note,created_by)
      values(v_product.id,'sale',-v_item.quantity,v_unit_cost,v_order_number,'Order checkout',v_user);
    end if;

    v_subtotal := v_subtotal + v_unit_price * v_item.quantity;
  end loop;

  if v_subtotal <= 0 then raise exception 'Cart is empty'; end if;

  update public.orders set subtotal=v_subtotal,total=v_subtotal,updated_at=now() where id=v_order_id;
  insert into public.order_events(order_id,event,note,created_by)
  values(v_order_id,'placed','Order placed via ' || p_method,v_user);
  delete from public.cart_items where user_id=v_user;
  return v_order_id;
end;
$$;

revoke all on function public.checkout_order(text,text,text,text) from public, anon;
grant execute on function public.checkout_order(text,text,text,text) to authenticated;

create or replace function public.confirm_order_payment(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  if not public.is_active_admin() then
    raise exception 'Administrator access required';
  end if;

  select * into v_order from public.orders where id = p_id for update;
  if v_order.id is null then raise exception 'Order not found'; end if;
  if v_order.order_status = 'cancelled' then raise exception 'Cannot confirm payment for a cancelled order'; end if;

  update public.orders
  set payment_status = 'paid',
      updated_at = now()
  where id = v_order.id;

  insert into public.user_library(user_id, chapter_id, order_item_id)
  select v_order.user_id, pc.chapter_id, oi.id
  from public.order_items oi
  join public.product_chapters pc on pc.product_id = oi.product_id
  where oi.order_id = v_order.id
    and oi.edition = 'digital'
  on conflict (user_id, chapter_id) do nothing;

  insert into public.novel_library(user_id, novel_chapter_id)
  select v_order.user_id, pnc.novel_chapter_id
  from public.order_items oi
  join public.product_novel_chapters pnc on pnc.product_id = oi.product_id
  where oi.order_id = v_order.id
    and oi.edition = 'digital'
  on conflict (user_id, novel_chapter_id) do nothing;

  insert into public.order_events(order_id,event,note,created_by)
  values(v_order.id,'payment_confirmed','Payment confirmed by administrator',auth.uid());
end;
$$;

revoke all on function public.confirm_order_payment(bigint) from public, anon;
grant execute on function public.confirm_order_payment(bigint) to authenticated;

create or replace function public.advance_order(p_id bigint, p_next text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_allowed boolean;
begin
  if not public.is_active_admin() then
    raise exception 'Administrator access required';
  end if;

  select * into v_order from public.orders where id = p_id for update;
  if v_order.id is null then raise exception 'Order not found'; end if;

  v_allowed := (v_order.order_status='placed' and p_next in ('processing','cancelled'))
    or (v_order.order_status='processing' and p_next in ('packed','cancelled'))
    or (v_order.order_status='packed' and p_next in ('shipped','cancelled'))
    or (v_order.order_status='shipped' and p_next='delivered');
  if not v_allowed then raise exception 'Invalid order transition'; end if;

  if p_next='cancelled' then
    insert into public.inventory_movements(product_id,movement_type,quantity_change,unit_cost,reference,note,created_by)
    select oi.product_id,'return',oi.quantity,oi.unit_cost,v_order.order_number,'Order cancelled, stock restored',auth.uid()
    from public.order_items oi
    where oi.order_id=v_order.id and oi.edition='physical';

    update public.products p
    set stock=p.stock+oi.quantity, updated_at=now()
    from public.order_items oi
    where oi.order_id=v_order.id and oi.edition='physical' and p.id=oi.product_id;

    update public.orders
    set order_status='cancelled',
        payment_status=case when payment_status='paid' then 'refunded' else payment_status end,
        updated_at=now()
    where id=v_order.id;
  else
    update public.orders
    set order_status=p_next,
        payment_status=case
          when p_next='delivered' and payment_method='COD' then 'paid'
          else payment_status
        end,
        updated_at=now()
    where id=v_order.id;
  end if;

  insert into public.order_events(order_id,event,note,created_by)
  values(v_order.id,p_next,'Status updated to ' || p_next,auth.uid());
end;
$$;

revoke all on function public.advance_order(bigint,text) from public, anon;
grant execute on function public.advance_order(bigint,text) to authenticated;

create or replace function public.review_series(
  p_series_id bigint,
  p_decision text,
  p_review_note text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_series public.manga_series%rowtype;
begin
  if not public.is_active_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_decision not in ('published','rejected','unpublished') then
    raise exception 'Invalid series decision';
  end if;

  select * into v_series from public.manga_series where id = p_series_id for update;
  if v_series.id is null then raise exception 'Series not found'; end if;

  update public.manga_series
  set publication_status = p_decision,
      review_note = nullif(btrim(coalesce(p_review_note,'')),''),
      approved_by = case when p_decision = 'published' then auth.uid() else approved_by end,
      approved_at = case when p_decision = 'published' then now() else approved_at end,
      updated_at = now()
  where id = v_series.id;
end;
$$;

revoke all on function public.review_series(bigint,text,text) from public, anon;
grant execute on function public.review_series(bigint,text,text) to authenticated;

create or replace function public.review_chapter(
  p_kind text,
  p_chapter_id bigint,
  p_decision text,
  p_review_note text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_active_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_kind not in ('manga','light_novel') then
    raise exception 'Invalid chapter type';
  end if;
  if p_decision not in ('published','rejected') then
    raise exception 'Invalid chapter decision';
  end if;

  if p_kind = 'manga' then
    update public.chapters
    set status = p_decision,
        review_note = nullif(btrim(coalesce(p_review_note,'')),'')
    where id = p_chapter_id;
    if not found then raise exception 'Chapter not found'; end if;
  else
    update public.novel_chapters
    set status = p_decision,
        review_note = nullif(btrim(coalesce(p_review_note,'')),'')
    where id = p_chapter_id;
    if not found then raise exception 'Novel chapter not found'; end if;
  end if;
end;
$$;

revoke all on function public.review_chapter(text,bigint,text,text) from public, anon;
grant execute on function public.review_chapter(text,bigint,text,text) to authenticated;
