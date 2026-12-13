-- Strict role separation at the database layer:
-- Only active reader ('customer') accounts may manage carts, place orders,
-- follow series, track reading progress, or apply to become creators.

create or replace function public.is_active_customer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'customer'
      and p.status = 'active'
  );
$$;

revoke all on function public.is_active_customer() from public, anon;
grant execute on function public.is_active_customer() to authenticated;

drop policy if exists "users manage own cart" on public.cart_items;
create policy "users manage own cart"
on public.cart_items for all to authenticated
using (user_id = (select auth.uid()) and public.is_active_customer())
with check (user_id = (select auth.uid()) and public.is_active_customer());

drop policy if exists "users manage own follows" on public.series_follows;
create policy "users manage own follows"
on public.series_follows for all to authenticated
using (user_id = (select auth.uid()) and public.is_active_customer())
with check (user_id = (select auth.uid()) and public.is_active_customer());

drop policy if exists "users manage own progress" on public.reading_progress;
create policy "users manage own progress"
on public.reading_progress for all to authenticated
using (user_id = (select auth.uid()) and public.is_active_customer())
with check (user_id = (select auth.uid()) and public.is_active_customer());

drop policy if exists "users manage own reader prefs" on public.user_reader_preferences;
create policy "users manage own reader prefs"
on public.user_reader_preferences for all to authenticated
using (user_id = (select auth.uid()) and public.is_active_customer())
with check (user_id = (select auth.uid()) and public.is_active_customer());

drop policy if exists "users submit own author applications" on public.author_applications;
create policy "users submit own author applications"
on public.author_applications for insert to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'pending'
  and public.is_active_customer()
);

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
  if not public.is_active_customer() then
    raise exception 'Only reader accounts can place orders';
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
