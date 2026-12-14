with digital_products as (
  select
    p.id as product_id,
    p.format,
    p.title,
    regexp_replace(
      p.title,
      '[[:space:]]+[Vv]ol[.]?[[:space:]]*[0-9]+$',
      ''
    ) as series_title,
    substring(p.title from '[Vv]ol[.]?[[:space:]]*([0-9]+)$')::integer as volume_number
  from public.products p
  where exists (
    select 1
    from public.product_variants pv
    where pv.product_id = p.id and pv.edition = 'digital'
  )
),
matched_products as (
  select
    dp.product_id,
    dp.format,
    s.id as series_id,
    count(*) over (partition by s.id) as product_count,
    row_number() over (partition by s.id order by dp.volume_number, dp.product_id) as product_rank
  from digital_products dp
  join public.manga_series s
    on (
      lower(s.title) = lower(dp.series_title)
      or (
        dp.series_title = 'Loxada Edition'
        and substring(s.title from '^Loxada Chronicle #([0-9]+):')::integer = dp.volume_number
      )
    )
    and (
      (dp.format = 'Manga' and s.series_type = 'manga')
      or (dp.format = 'Light Novel' and s.series_type = 'light_novel')
    )
  where dp.volume_number is not null
),
manga_chapters as (
  select
    c.id as chapter_id,
    c.series_id,
    count(*) over (partition by c.series_id) as chapter_count,
    row_number() over (partition by c.series_id order by c.chapter_number, c.id) as chapter_rank
  from public.chapters c
),
manga_mapping as (
  select mp.product_id, mc.chapter_id
  from matched_products mp
  join manga_chapters mc on mc.series_id = mp.series_id
  where mp.format = 'Manga'
    and (
      mp.product_count = 1
      or (mp.product_count = mc.chapter_count and mp.product_rank = mc.chapter_rank)
    )
)
insert into public.product_chapters (product_id, chapter_id)
select product_id, chapter_id
from manga_mapping
on conflict (product_id, chapter_id) do nothing;

with digital_products as (
  select
    p.id as product_id,
    p.format,
    p.title,
    regexp_replace(
      p.title,
      '[[:space:]]+[Vv]ol[.]?[[:space:]]*[0-9]+$',
      ''
    ) as series_title,
    substring(p.title from '[Vv]ol[.]?[[:space:]]*([0-9]+)$')::integer as volume_number
  from public.products p
  where exists (
    select 1
    from public.product_variants pv
    where pv.product_id = p.id and pv.edition = 'digital'
  )
),
matched_products as (
  select
    dp.product_id,
    dp.format,
    s.id as series_id,
    count(*) over (partition by s.id) as product_count,
    row_number() over (partition by s.id order by dp.volume_number, dp.product_id) as product_rank
  from digital_products dp
  join public.manga_series s
    on (
      lower(s.title) = lower(dp.series_title)
      or (
        dp.series_title = 'Loxada Edition'
        and substring(s.title from '^Loxada Chronicle #([0-9]+):')::integer = dp.volume_number
      )
    )
    and dp.format = 'Light Novel'
    and s.series_type = 'light_novel'
  where dp.volume_number is not null
),
novel_chapters as (
  select
    nc.id as novel_chapter_id,
    nc.series_id,
    count(*) over (partition by nc.series_id) as chapter_count,
    row_number() over (partition by nc.series_id order by nc.chapter_number, nc.id) as chapter_rank
  from public.novel_chapters nc
),
novel_mapping as (
  select mp.product_id, nc.novel_chapter_id
  from matched_products mp
  join novel_chapters nc on nc.series_id = mp.series_id
  where mp.product_count = 1
    or (mp.product_count = nc.chapter_count and mp.product_rank = nc.chapter_rank)
)
insert into public.product_novel_chapters (product_id, novel_chapter_id)
select product_id, novel_chapter_id
from novel_mapping
on conflict (product_id, novel_chapter_id) do nothing;

insert into public.user_library (user_id, chapter_id, order_item_id)
select o.user_id, pc.chapter_id, oi.id
from public.orders o
join public.order_items oi on oi.order_id = o.id
join public.product_chapters pc on pc.product_id = oi.product_id
where o.payment_status = 'paid'
  and oi.edition = 'digital'
on conflict (user_id, chapter_id) do nothing;

insert into public.novel_library (user_id, novel_chapter_id)
select o.user_id, pnc.novel_chapter_id
from public.orders o
join public.order_items oi on oi.order_id = o.id
join public.product_novel_chapters pnc on pnc.product_id = oi.product_id
where o.payment_status = 'paid'
  and oi.edition = 'digital'
on conflict (user_id, novel_chapter_id) do nothing;

create or replace function public.grant_digital_library_on_paid_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_active_admin() then
    raise exception 'Administrator access required';
  end if;

  if old.payment_status is distinct from new.payment_status
     and new.payment_status = 'paid' then
    insert into public.user_library (user_id, chapter_id, order_item_id)
    select new.user_id, pc.chapter_id, oi.id
    from public.order_items oi
    join public.product_chapters pc on pc.product_id = oi.product_id
    where oi.order_id = new.id
      and oi.edition = 'digital'
    on conflict (user_id, chapter_id) do nothing;

    insert into public.novel_library (user_id, novel_chapter_id)
    select new.user_id, pnc.novel_chapter_id
    from public.order_items oi
    join public.product_novel_chapters pnc on pnc.product_id = oi.product_id
    where oi.order_id = new.id
      and oi.edition = 'digital'
    on conflict (user_id, novel_chapter_id) do nothing;
  end if;

  return new;
end;
$$;

revoke all on function public.grant_digital_library_on_paid_order() from public, anon, authenticated;

drop trigger if exists orders_grant_digital_library_on_paid on public.orders;
create trigger orders_grant_digital_library_on_paid
after update of payment_status on public.orders
for each row
when (old.payment_status is distinct from new.payment_status and new.payment_status = 'paid')
execute function public.grant_digital_library_on_paid_order();
