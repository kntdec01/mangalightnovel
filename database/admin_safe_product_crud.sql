create or replace function public.admin_edit_product(p_id bigint,p_expected_stock integer,p_fields jsonb) returns void language plpgsql security invoker set search_path='' as $$
declare oldrow public.products%rowtype; newrow public.products%rowtype;
begin
if not coalesce(public.is_active_admin(),false) then raise exception 'Admin required'; end if;
select * into strict oldrow from public.products where id=p_id for update;
if oldrow.stock is distinct from p_expected_stock then raise exception 'Stock changed; reload'; end if;
newrow:=jsonb_populate_record(oldrow,p_fields);
if newrow.stock<0 or newrow.price<0 or newrow.digital_price<0 or newrow.acquisition_cost<0 then raise exception 'Invalid values'; end if;
update public.products set title=newrow.title,format=newrow.format,status=newrow.status,price=newrow.price,digital_price=newrow.digital_price,acquisition_cost=newrow.acquisition_cost,stock=newrow.stock,cover_path=newrow.cover_path,genre=newrow.genre,author=newrow.author,publisher=newrow.publisher,synopsis=newrow.synopsis,updated_at=now() where id=p_id;
if newrow.stock<>oldrow.stock then insert into public.inventory_movements(product_id,movement_type,quantity_change,unit_cost,reference,note,created_by) values(p_id,'adjustment',newrow.stock-oldrow.stock,newrow.acquisition_cost,oldrow.sku,'Product editor',auth.uid()); end if;
end $$;
create or replace function public.admin_remove_product(p_id bigint) returns text language plpgsql security invoker set search_path='' as $$
begin
if not coalesce(public.is_active_admin(),false) then raise exception 'Admin required'; end if;
perform id from public.products where id=p_id for update;
if not found then raise exception 'Product missing'; end if;
if exists(select 1 from public.order_items where product_id=p_id) or exists(select 1 from public.inventory_movements where product_id=p_id) or exists(select 1 from public.purchase_order_items where product_id=p_id) or exists(select 1 from public.sales_forecasts where product_id=p_id) or exists(select 1 from public.analytics_history where product_id=p_id) or exists(select 1 from public.product_chapters where product_id=p_id) or exists(select 1 from public.product_novel_chapters where product_id=p_id) or exists(select 1 from public.product_variants where product_id=p_id) then update public.products set status='archived',updated_at=now() where id=p_id;return 'archived'; end if;
begin delete from public.products where id=p_id;return 'deleted'; exception when foreign_key_violation then update public.products set status='archived',updated_at=now() where id=p_id;return 'archived'; end;
end $$;
revoke all on function public.admin_edit_product(bigint,integer,jsonb),public.admin_remove_product(bigint) from public,anon;
grant execute on function public.admin_edit_product(bigint,integer,jsonb),public.admin_remove_product(bigint) to authenticated;