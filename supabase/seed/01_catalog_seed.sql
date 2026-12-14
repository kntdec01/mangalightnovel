-- Idempotent seed script for Phase 3: Categories, Suppliers, Warehouses, Product Variants, and Category Links.
-- Safe to re-run repeatedly without creating duplicates.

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

insert into public.suppliers (name, contact_name, email, phone, address, terms, status)
values
  ('Kuroshio Print & Bindery', 'Kenji Takahashi', 'orders@kuroshioprint.ph', '+63 2 8555 0142', '18 Pioneer St., Mandaluyong, Metro Manila', 'Net 30', 'active'),
  ('Manila Manga Distribution Co.', 'Clarisse Mendoza', 'supply@manilamanga.ph', '+63 2 8555 0189', '420 Shaw Blvd., Pasig City, Metro Manila', 'Net 45', 'active'),
  ('Kyoto Light Press Exports', 'Haruka Sato', 'exports@kyotolightpress.jp', '+81 75 555 0118', 'Nakagyo Ward, Kyoto, Japan', 'Net 30', 'active'),
  ('Archipelago Collectibles Trading', 'Rafael Bautista', 'procurement@archipelagocollectibles.ph', '+63 32 555 0174', 'AS Fortuna St., Mandaue, Cebu', 'COD / Net 15', 'active')
on conflict (name) do nothing;

insert into public.warehouses (name, location)
values
  ('Manila Main Branch', 'Quezon City, Metro Manila'),
  ('Cebu Visayas Branch', 'Cebu Business Park, Cebu City'),
  ('Davao Mindanao Branch', 'J.P. Laurel Ave., Davao City')
on conflict (name) do nothing;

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

insert into public.product_variants (product_id, variant_name, sku, price, stock, edition)
select p.id, 'Paperback', coalesce(p.sku, 'LXD-' || p.id) || '-PB', p.price, p.stock, 'physical'
from public.products p
where p.format in ('Manga', 'Light Novel')
on conflict (product_id, variant_name) do nothing;

insert into public.product_variants (product_id, variant_name, sku, price, stock, edition)
select p.id, 'Hardcover', coalesce(p.sku, 'LXD-' || p.id) || '-HC', round(p.price + 180, 2), greatest(1, floor(p.stock / 2.0)::int), 'physical'
from public.products p
where p.format in ('Manga', 'Light Novel')
on conflict (product_id, variant_name) do nothing;

insert into public.product_variants (product_id, variant_name, sku, price, stock, edition)
select p.id, 'Digital', coalesce(p.sku, 'LXD-' || p.id) || '-DG',
  case when p.digital_price > 0 then p.digital_price else round(p.price * 0.50, 2) end,
  0, 'digital'
from public.products p
where p.format in ('Manga', 'Light Novel')
on conflict (product_id, variant_name) do nothing;

insert into public.product_variants (product_id, variant_name, sku, price, stock, edition)
select p.id, 'Standard Edition', coalesce(p.sku, 'LXD-' || p.id) || '-STD', p.price, p.stock, 'physical'
from public.products p
where p.format = 'Merchandise'
on conflict (product_id, variant_name) do nothing;
