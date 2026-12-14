alter table public.order_items alter column product_id drop not null;
alter table public.order_items drop constraint order_items_product_id_fkey, add constraint order_items_product_id_fkey foreign key(product_id) references public.products(id) on delete set null;
alter table public.inventory_movements alter column product_id drop not null;
alter table public.inventory_movements drop constraint inventory_movements_product_id_fkey, add constraint inventory_movements_product_id_fkey foreign key(product_id) references public.products(id) on delete set null;
alter table public.purchase_order_items alter column product_id drop not null;
alter table public.purchase_order_items drop constraint purchase_order_items_product_id_fkey, add constraint purchase_order_items_product_id_fkey foreign key(product_id) references public.products(id) on delete set null;
alter table public.sales_forecasts drop constraint sales_forecasts_product_id_fkey, add constraint sales_forecasts_product_id_fkey foreign key(product_id) references public.products(id) on delete set null;
create or replace function public.admin_remove_product(p_id bigint) returns text language plpgsql security definer set search_path='' as $$
declare p public.products%rowtype;
begin
if auth.uid() is null or not coalesce(public.is_active_admin(),false) then raise exception 'Admin required'; end if;
select * into strict p from public.products where id=p_id for update;
if p.status<>'archived' then update public.products set status='archived',updated_at=now() where id=p_id;return 'archived';end if;
if exists(select 1 from public.order_items i join public.orders o on o.id=i.order_id where i.product_id=p_id and (o.order_status not in ('delivered','cancelled') or (o.order_status<>'cancelled' and o.payment_status not in ('paid','refunded')))) then raise exception 'Finish outstanding orders before permanent deletion';end if;
if exists(select 1 from public.purchase_order_items where product_id=p_id and received_quantity<quantity) then raise exception 'Finish outstanding purchase orders before permanent deletion';end if;
update public.order_items set title_snapshot=coalesce(nullif(title_snapshot,''),p.title) where product_id=p_id;
update public.inventory_movements set note=concat_ws(' | ',note,'Deleted product: '||p.title||' ('||p.sku||')') where product_id=p_id;
delete from public.products where id=p_id;
return 'deleted';
end $$;
revoke all on function public.admin_remove_product(bigint) from public,anon;
grant execute on function public.admin_remove_product(bigint) to authenticated;