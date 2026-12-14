-- Phase 3: Categories slug, manga_series.category_id, product_variants edition/RLS,
-- and idempotent seed for categories, suppliers, warehouses, product_variants, and category links.

-- 1. Schema additions (idempotent)
alter table public.categories add column if not exists slug text;
create unique index if not exists idx_categories_slug on public.categories (slug) where slug is not null;

alter table public.manga_series add column if not exists category_id bigint references public.categories(id) on delete set null;
create index if not exists idx_manga_series_category_id on public.manga_series (category_id);

alter table public.product_variants add column if not exists edition text not null default 'physical';
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'product_variants_edition_check'
      and conrelid = 'public.product_variants'::regclass
  ) then
    alter table public.product_variants
      add constraint product_variants_edition_check check (edition in ('physical', 'digital'));
  end if;
end $$;

create unique index if not exists idx_suppliers_name on public.suppliers (name);
create unique index if not exists idx_warehouses_name on public.warehouses (name);
create unique index if not exists idx_product_variants_product_variant on public.product_variants (product_id, variant_name);

-- Public read access for product_variants on active products (single policy per role/action)
drop policy if exists "active admin manages product_variants" on public.product_variants;
drop policy if exists "product_variants_select_anon" on public.product_variants;
drop policy if exists "product_variants_select_auth" on public.product_variants;
drop policy if exists "product_variants_insert" on public.product_variants;
drop policy if exists "product_variants_update" on public.product_variants;
drop policy if exists "product_variants_delete" on public.product_variants;

create policy "product_variants_select_anon"
on public.product_variants for select to anon
using (
  exists (
    select 1 from public.products p
    where p.id = product_variants.product_id and p.status = 'active'
  )
);

create policy "product_variants_select_auth"
on public.product_variants for select to authenticated
using (
  public.is_active_admin()
  or exists (
    select 1 from public.products p
    where p.id = product_variants.product_id and p.status = 'active'
  )
);

create policy "product_variants_insert"
on public.product_variants for insert to authenticated
with check (public.is_active_admin());

create policy "product_variants_update"
on public.product_variants for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

create policy "product_variants_delete"
on public.product_variants for delete to authenticated
using (public.is_active_admin());

-- 2. Seed categories
insert into public.categories (name, slug)
values
  ('Shounen', 'shounen'),
  ('Seinen', 'seinen'),
  ('Shoujo', 'shoujo'),
  ('Isekai', 'isekai'),
  ('Romance', 'romance'),
  ('Fantasy', 'fantasy'),
  ('Slice of Life', 'slice-of-life'),
  ('Horror', 'horror'),
  ('Sports', 'sports'),
  ('Mystery', 'mystery')
on conflict (name) do update
  set slug = coalesce(public.categories.slug, excluded.slug);

-- 3. Seed suppliers (4 realistic Philippine/Japanese publishing & print partners)
insert into public.suppliers (name, contact_name, email, phone, address, terms, status)
values
  ('Kuroshio Print & Bindery', 'Kenji Takahashi', 'orders@kuroshioprint.ph', '+63 2 8555 0142', '18 Pioneer St., Mandaluyong, Metro Manila', 'Net 30', 'active'),
  ('Manila Manga Distribution Co.', 'Clarisse Mendoza', 'supply@manilamanga.ph', '+63 2 8555 0189', '420 Shaw Blvd., Pasig City, Metro Manila', 'Net 45', 'active'),
  ('Kyoto Light Press Exports', 'Haruka Sato', 'exports@kyotolightpress.jp', '+81 75 555 0118', 'Nakagyo Ward, Kyoto, Japan', 'Net 30', 'active'),
  ('Archipelago Collectibles Trading', 'Rafael Bautista', 'procurement@archipelagocollectibles.ph', '+63 32 555 0174', 'AS Fortuna St., Mandaue, Cebu', 'COD / Net 15', 'active')
on conflict (name) do nothing;

-- 4. Seed warehouses (3 branches matching "print shipped from branches")
insert into public.warehouses (name, location)
values
  ('Manila Main Branch', 'Quezon City, Metro Manila'),
  ('Cebu Visayas Branch', 'Cebu Business Park, Cebu City'),
  ('Davao Mindanao Branch', 'J.P. Laurel Ave., Davao City')
on conflict (name) do nothing;

-- 5. Link every product to a category based on genre/format
update public.products p
set category_id = c.id
from public.categories c
where p.category_id is null
  and c.slug = case
    when coalesce(p.genre, '') ilike '%isekai%' then 'isekai'
    when coalesce(p.genre, '') ilike '%romance%' then 'romance'
    when coalesce(p.genre, '') ilike '%mystery%' then 'mystery'
    when coalesce(p.genre, '') ilike '%horror%' then 'horror'
    when coalesce(p.genre, '') ilike '%sports%' then 'sports'
    when coalesce(p.genre, '') ilike '%slice of life%' then 'slice-of-life'
    when coalesce(p.genre, '') ilike '%fantasy%' then 'fantasy'
    when coalesce(p.genre, '') ilike '%sci-fi%' then 'seinen'
    when coalesce(p.genre, '') ilike '%action%' then 'shounen'
    else 'shounen'
  end;

-- 6. Link every manga_series / light_novel to a category based on genre
update public.manga_series s
set category_id = c.id
from public.categories c
where s.category_id is null
  and c.slug = case
    when coalesce(s.genre, '') ilike '%isekai%' then 'isekai'
    when coalesce(s.genre, '') ilike '%romance%' then 'romance'
    when coalesce(s.genre, '') ilike '%mystery%' then 'mystery'
    when coalesce(s.genre, '') ilike '%horror%' then 'horror'
    when coalesce(s.genre, '') ilike '%sports%' then 'sports'
    when coalesce(s.genre, '') ilike '%slice of life%' then 'slice-of-life'
    when coalesce(s.genre, '') ilike '%fantasy%' then 'fantasy'
    when coalesce(s.genre, '') ilike '%sci-fi%' then 'seinen'
    when coalesce(s.genre, '') ilike '%action%' then 'shounen'
    else 'fantasy'
  end;

-- 7. Seed product_variants for every product
-- Physical Paperback (all Manga & Light Novel)
insert into public.product_variants (product_id, variant_name, sku, price, stock, edition)
select
  p.id,
  'Paperback',
  coalesce(p.sku, 'LXD-' || p.id) || '-PB',
  p.price,
  p.stock,
  'physical'
from public.products p
where p.format in ('Manga', 'Light Novel')
on conflict (product_id, variant_name) do nothing;

-- Physical Hardcover (all Manga & Light Novel)
insert into public.product_variants (product_id, variant_name, sku, price, stock, edition)
select
  p.id,
  'Hardcover',
  coalesce(p.sku, 'LXD-' || p.id) || '-HC',
  round(p.price + 180, 2),
  greatest(1, floor(p.stock / 2.0)::int),
  'physical'
from public.products p
where p.format in ('Manga', 'Light Novel')
on conflict (product_id, variant_name) do nothing;

-- Digital Edition (all Manga & Light Novel; stock ignored/unlimited, stored as 0)
insert into public.product_variants (product_id, variant_name, sku, price, stock, edition)
select
  p.id,
  'Digital',
  coalesce(p.sku, 'LXD-' || p.id) || '-DG',
  case when p.digital_price > 0 then p.digital_price else round(p.price * 0.50, 2) end,
  0,
  'digital'
from public.products p
where p.format in ('Manga', 'Light Novel')
on conflict (product_id, variant_name) do nothing;

-- Physical Standard & Collector editions for Merchandise
insert into public.product_variants (product_id, variant_name, sku, price, stock, edition)
select
  p.id,
  'Standard Edition',
  coalesce(p.sku, 'LXD-' || p.id) || '-STD',
  p.price,
  p.stock,
  'physical'
from public.products p
where p.format = 'Merchandise'
on conflict (product_id, variant_name) do nothing;
