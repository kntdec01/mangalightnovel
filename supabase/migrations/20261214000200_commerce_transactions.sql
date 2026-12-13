-- Atomic commerce transactions for Loxada Books.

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

  select * into v_order
  from public.orders
  where id = p_id
  for update;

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

  select * into v_order
  from public.orders
  where id = p_id
  for update;

  if v_order.id is null then raise exception 'Order not found'; end if;

  v_allowed := (v_order.order_status='placed' and p_next in ('processing','cancelled'))
    or (v_order.order_status='processing' and p_next in ('packed','cancelled'))
    or (v_order.order_status='packed' and p_next in ('shipped','cancelled'))
    or (v_order.order_status='shipped' and p_next='delivered');
  if not v_allowed then raise exception 'Invalid order transition'; end if;

  if p_next='cancelled' then
    insert into public.inventory_movements(product_id,movement_type,quantity_change,unit_cost,reference,note,created_by)
    select oi.product_id,'return',oi.quantity,oi.unit_cost,v_order.order_number,'Order cancellation restoration',auth.uid()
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
