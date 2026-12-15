create table public.creator_earnings (
 order_item_id bigint primary key references public.order_items(id) on delete restrict,
 creator_id uuid not null references public.profiles(id), title text not null,
 gross numeric(14,2) not null check(gross>=0), royalty numeric(14,2) not null check(royalty>=0),
 status text not null check(status in ('earned','reversed')), created_at timestamptz not null default now()
);
alter table public.creator_earnings enable row level security;
revoke all on public.creator_earnings from anon,authenticated;
grant select on public.creator_earnings to authenticated;
create policy creator_earnings_read on public.creator_earnings for select to authenticated using (creator_id=auth.uid() or public.is_active_admin());
create table public.creator_payouts (
 id bigint generated always as identity primary key, creator_id uuid not null references public.profiles(id),
 amount numeric(14,2) not null check(amount>0), method text not null check(method in ('GCash','Maya','Bank transfer')),
 status text not null default 'requested' check(status in ('requested','paid','rejected')),
 reference text unique, created_at timestamptz not null default now(), reviewed_at timestamptz, reviewed_by uuid
);
alter table public.creator_payouts enable row level security;
revoke all on public.creator_payouts from anon,authenticated;
grant select on public.creator_payouts to authenticated;
create policy creator_payouts_read on public.creator_payouts for select to authenticated using (creator_id=auth.uid() or public.is_active_admin());
create function public.record_creator_royalties() returns trigger language plpgsql security definer set search_path='' as $$
begin
if new.payment_status='paid' then
 insert into public.creator_earnings(order_item_id,creator_id,title,gross,royalty,status)
 select oi.id, owners.creator_id,oi.title_snapshot,oi.quantity*oi.unit_price,round(oi.quantity*oi.unit_price*0.70,2),'earned'
 from public.order_items oi
 cross join lateral (select (array_agg(distinct s.creator_id))[1] creator_id,count(distinct s.creator_id) n,count(*) filter(where s.creator_id is null) missing
 from public.manga_series s where s.id in (
 select p.manga_series_id from public.products p where p.id=oi.product_id
 union select c.series_id from public.product_chapters pc join public.chapters c on c.id=pc.chapter_id where pc.product_id=oi.product_id
 union select c.series_id from public.product_novel_chapters pc join public.novel_chapters c on c.id=pc.novel_chapter_id where pc.product_id=oi.product_id)) owners
 join public.profiles pr on pr.id=owners.creator_id and pr.role='author'
 where oi.order_id=new.id and oi.edition='digital' and oi.unit_price>0 and owners.n=1 and owners.missing=0
 on conflict(order_item_id) do update set status='earned';
elsif new.payment_status<>'paid' then
 update public.creator_earnings set status='reversed' where order_item_id in(select id from public.order_items where order_id=new.id);
end if;
return new;
end $$;
revoke all on function public.record_creator_royalties() from public,anon,authenticated;
create trigger record_creator_royalties after update of payment_status on public.orders for each row when(old.payment_status is distinct from new.payment_status) execute function public.record_creator_royalties();
create function public.request_creator_payout(p_amount numeric,p_method text) returns void language plpgsql security definer set search_path='' as $$
declare balance numeric;
begin
if not exists(select 1 from public.profiles where id=auth.uid() and role='author' and status='active') then raise exception 'Active creator required'; end if;
perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
select coalesce(sum(royalty),0) into balance from public.creator_earnings where creator_id=auth.uid() and status='earned';
balance:=balance-(select coalesce(sum(amount),0) from public.creator_payouts where creator_id=auth.uid() and status in ('requested','paid'));
if p_amount is null or p_amount<100 or p_amount>balance or p_amount<>round(p_amount,2) then raise exception 'Invalid amount or insufficient balance (minimum PHP 100)'; end if;
insert into public.creator_payouts(creator_id,amount,method) values(auth.uid(),p_amount,p_method);
end $$;
create function public.review_creator_payout(p_id bigint,p_decision text,p_reference text default '') returns void language plpgsql security definer set search_path='' as $$
declare p public.creator_payouts%rowtype; balance numeric;
begin
if not public.is_active_admin() then raise exception 'Administrator required'; end if;
select * into p from public.creator_payouts where id=p_id;
if not found then raise exception 'Payout not found'; end if;
perform pg_advisory_xact_lock(hashtextextended(p.creator_id::text,0));
select * into p from public.creator_payouts where id=p_id for update;
if p.status<>'requested' or p_decision not in ('paid','rejected') then raise exception 'Invalid payout decision'; end if;
if p_decision='paid' then
 if length(trim(coalesce(p_reference,'')))<3 then raise exception 'Transfer reference required'; end if;
 select coalesce(sum(royalty),0) into balance from public.creator_earnings where creator_id=p.creator_id and status='earned';
 balance:=balance-(select coalesce(sum(amount),0) from public.creator_payouts where creator_id=p.creator_id and status='paid');
 if balance<p.amount then raise exception 'Insufficient earnings after refunds'; end if;
end if;
update public.creator_payouts set status=p_decision,reference=case when p_decision='paid' then trim(p_reference) else null end,reviewed_at=now(),reviewed_by=auth.uid() where id=p_id;
end $$;
revoke all on function public.request_creator_payout(numeric,text),public.review_creator_payout(bigint,text,text) from public,anon;
grant execute on function public.request_creator_payout(numeric,text),public.review_creator_payout(bigint,text,text) to authenticated;