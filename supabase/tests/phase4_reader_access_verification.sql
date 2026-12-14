with published_manga as (
  select c.id, c.title
  from public.chapters c
  join public.manga_series s on s.id = c.series_id
  where c.status = 'published'
    and s.publication_status = 'published'
    and s.series_type = 'manga'
),
page_counts as (
  select pm.id, pm.title, count(cp.id)::integer as page_count
  from published_manga pm
  left join public.chapter_pages cp on cp.chapter_id = pm.id
  group by pm.id, pm.title
),
digital_products as (
  select p.id, p.title
  from public.products p
  where exists (
    select 1
    from public.product_variants pv
    where pv.product_id = p.id and pv.edition = 'digital'
  )
),
unmapped_products as (
  select dp.id, dp.title
  from digital_products dp
  where not exists (
    select 1 from public.product_chapters pc where pc.product_id = dp.id
  )
    and not exists (
      select 1 from public.product_novel_chapters pnc where pnc.product_id = dp.id
    )
),
unmapped_paid_items as (
  select oi.id, oi.product_id
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where o.payment_status = 'paid'
    and oi.edition = 'digital'
    and not exists (
      select 1 from public.product_chapters pc where pc.product_id = oi.product_id
    )
    and not exists (
      select 1 from public.product_novel_chapters pnc where pnc.product_id = oi.product_id
    )
),
unentitled_paid_items as (
  select oi.id
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where o.payment_status = 'paid'
    and oi.edition = 'digital'
    and (
      exists (
        select 1
        from public.product_chapters pc
        where pc.product_id = oi.product_id
          and not exists (
            select 1
            from public.user_library ul
            where ul.user_id = o.user_id and ul.chapter_id = pc.chapter_id
          )
      )
      or exists (
        select 1
        from public.product_novel_chapters pnc
        where pnc.product_id = oi.product_id
          and not exists (
            select 1
            from public.novel_library nl
            where nl.user_id = o.user_id and nl.novel_chapter_id = pnc.novel_chapter_id
          )
      )
    )
)
select jsonb_build_object(
  'published_manga_chapters', (select count(*) from published_manga),
  'manga_chapters_with_5_to_8_pages', (
    select count(*) from page_counts where page_count between 5 and 8
  ),
  'manga_chapters_with_invalid_page_count', (
    select count(*) from page_counts where page_count < 5 or page_count > 8
  ),
  'product_chapter_links', (select count(*) from public.product_chapters),
  'product_novel_chapter_links', (select count(*) from public.product_novel_chapters),
  'unmapped_digital_products', coalesce((
    select jsonb_agg(jsonb_build_object('product_id', id, 'title', title) order by id)
    from unmapped_products
  ), '[]'::jsonb),
  'paid_digital_order_items_without_product_mapping', (select count(*) from unmapped_paid_items),
  'paid_mapped_order_items_without_entitlements', (select count(*) from unentitled_paid_items),
  'paid_order_entitlement_trigger_installed', exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.orders'::regclass
      and tgname = 'orders_grant_digital_library_on_paid'
      and not tgisinternal
  )
) as phase4_verification;
