-- Phase 2: RLS initplan optimization, merging overlapping permissive policies, and covering indexes on foreign keys.

-- 1. author_applications
drop policy if exists "active admin manages author_applications" on public.author_applications;
drop policy if exists "users read own author applications" on public.author_applications;
drop policy if exists "users submit own author applications" on public.author_applications;
drop policy if exists "author_applications_select" on public.author_applications;
drop policy if exists "author_applications_insert" on public.author_applications;
drop policy if exists "author_applications_update" on public.author_applications;
drop policy if exists "author_applications_delete" on public.author_applications;

create policy "author_applications_select"
on public.author_applications for select to authenticated
using (user_id = (select auth.uid()) or public.is_active_admin());

create policy "author_applications_insert"
on public.author_applications for insert to authenticated
with check (
  (user_id = (select auth.uid()) and status = 'pending' and public.is_active_customer())
  or public.is_active_admin()
);

create policy "author_applications_update"
on public.author_applications for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

create policy "author_applications_delete"
on public.author_applications for delete to authenticated
using (public.is_active_admin());

-- 2. categories
drop policy if exists "active admin manages categories" on public.categories;
drop policy if exists "public read categories" on public.categories;
drop policy if exists "categories_select_anon" on public.categories;
drop policy if exists "categories_select_auth" on public.categories;
drop policy if exists "categories_insert" on public.categories;
drop policy if exists "categories_update" on public.categories;
drop policy if exists "categories_delete" on public.categories;

create policy "categories_select_anon"
on public.categories for select to anon
using (true);

create policy "categories_select_auth"
on public.categories for select to authenticated
using (true);

create policy "categories_insert"
on public.categories for insert to authenticated
with check (public.is_active_admin());

create policy "categories_update"
on public.categories for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

create policy "categories_delete"
on public.categories for delete to authenticated
using (public.is_active_admin());

-- 3. chapter_comments
drop policy if exists "active admin manages chapter_comments" on public.chapter_comments;
drop policy if exists "users create own comments" on public.chapter_comments;
drop policy if exists "users read visible comments" on public.chapter_comments;
drop policy if exists "chapter_comments_select_anon" on public.chapter_comments;
drop policy if exists "chapter_comments_select_auth" on public.chapter_comments;
drop policy if exists "chapter_comments_insert" on public.chapter_comments;
drop policy if exists "chapter_comments_update" on public.chapter_comments;
drop policy if exists "chapter_comments_delete" on public.chapter_comments;

create policy "chapter_comments_select_anon"
on public.chapter_comments for select to anon
using (status = 'visible');

create policy "chapter_comments_select_auth"
on public.chapter_comments for select to authenticated
using (status = 'visible' or user_id = (select auth.uid()) or public.is_active_admin());

create policy "chapter_comments_insert"
on public.chapter_comments for insert to authenticated
with check ((user_id = (select auth.uid()) and status = 'visible') or public.is_active_admin());

create policy "chapter_comments_update"
on public.chapter_comments for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

create policy "chapter_comments_delete"
on public.chapter_comments for delete to authenticated
using (public.is_active_admin());

-- 4. chapter_pages
drop policy if exists "active admin manages chapter_pages" on public.chapter_pages;
drop policy if exists "authors manage own draft chapter pages" on public.chapter_pages;
drop policy if exists "read accessible manga pages" on public.chapter_pages;
drop policy if exists "chapter_pages_select_anon" on public.chapter_pages;
drop policy if exists "chapter_pages_select_auth" on public.chapter_pages;
drop policy if exists "chapter_pages_insert" on public.chapter_pages;
drop policy if exists "chapter_pages_update" on public.chapter_pages;
drop policy if exists "chapter_pages_delete" on public.chapter_pages;

create policy "chapter_pages_select_anon"
on public.chapter_pages for select to anon
using (
  exists (
    select 1
    from public.chapters c
    join public.manga_series s on s.id = c.series_id
    where c.id = chapter_pages.chapter_id
      and c.status = 'published'
      and s.publication_status = 'published'
      and c.access_type = 'free'
  )
);

create policy "chapter_pages_select_auth"
on public.chapter_pages for select to authenticated
using (
  public.is_active_admin()
  or exists (
    select 1
    from public.chapters c
    join public.manga_series s on s.id = c.series_id
    where c.id = chapter_pages.chapter_id
      and (
        (
          c.status = 'published'
          and s.publication_status = 'published'
          and (
            c.access_type = 'free'
            or exists (
              select 1 from public.user_library ul
              where ul.chapter_id = c.id and ul.user_id = (select auth.uid())
            )
          )
        )
        or (
          s.creator_id = (select auth.uid())
          and exists (
            select 1 from public.profiles p
            where p.id = (select auth.uid()) and p.role = 'author' and p.status = 'active'
          )
        )
      )
  )
);

create policy "chapter_pages_insert"
on public.chapter_pages for insert to authenticated
with check (
  public.is_active_admin()
  or exists (
    select 1
    from public.chapters c
    join public.manga_series s on s.id = c.series_id
    join public.profiles p on p.id = s.creator_id
    where c.id = chapter_pages.chapter_id
      and c.status in ('draft', 'rejected')
      and s.creator_id = (select auth.uid())
      and p.role = 'author'
      and p.status = 'active'
  )
);

create policy "chapter_pages_update"
on public.chapter_pages for update to authenticated
using (
  public.is_active_admin()
  or exists (
    select 1
    from public.chapters c
    join public.manga_series s on s.id = c.series_id
    join public.profiles p on p.id = s.creator_id
    where c.id = chapter_pages.chapter_id
      and c.status in ('draft', 'rejected')
      and s.creator_id = (select auth.uid())
      and p.role = 'author'
      and p.status = 'active'
  )
)
with check (
  public.is_active_admin()
  or exists (
    select 1
    from public.chapters c
    join public.manga_series s on s.id = c.series_id
    join public.profiles p on p.id = s.creator_id
    where c.id = chapter_pages.chapter_id
      and c.status in ('draft', 'rejected')
      and s.creator_id = (select auth.uid())
      and p.role = 'author'
      and p.status = 'active'
  )
);

create policy "chapter_pages_delete"
on public.chapter_pages for delete to authenticated
using (
  public.is_active_admin()
  or exists (
    select 1
    from public.chapters c
    join public.manga_series s on s.id = c.series_id
    join public.profiles p on p.id = s.creator_id
    where c.id = chapter_pages.chapter_id
      and c.status in ('draft', 'rejected')
      and s.creator_id = (select auth.uid())
      and p.role = 'author'
      and p.status = 'active'
  )
);

-- 5. chapters
drop policy if exists "active admin manages chapters" on public.chapters;
drop policy if exists "authors create own draft chapters" on public.chapters;
drop policy if exists "public read published chapters" on public.chapters;
drop policy if exists "authors update own draft chapters" on public.chapters;
drop policy if exists "chapters_select_anon" on public.chapters;
drop policy if exists "chapters_select_auth" on public.chapters;
drop policy if exists "chapters_insert" on public.chapters;
drop policy if exists "chapters_update" on public.chapters;
drop policy if exists "chapters_delete" on public.chapters;

create policy "chapters_select_anon"
on public.chapters for select to anon
using (
  status = 'published'
  and exists (
    select 1 from public.manga_series s
    where s.id = chapters.series_id and s.publication_status = 'published'
  )
);

create policy "chapters_select_auth"
on public.chapters for select to authenticated
using (
  public.is_active_admin()
  or (
    status = 'published'
    and exists (
      select 1 from public.manga_series s
      where s.id = chapters.series_id and s.publication_status = 'published'
    )
  )
  or (
    exists (
      select 1 from public.manga_series s
      where s.id = chapters.series_id and s.creator_id = (select auth.uid())
    )
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'author' and p.status = 'active'
    )
  )
);

create policy "chapters_insert"
on public.chapters for insert to authenticated
with check (
  public.is_active_admin()
  or (
    status = 'draft'
    and exists (
      select 1
      from public.manga_series s
      join public.profiles p on p.id = s.creator_id
      where s.id = chapters.series_id
        and s.creator_id = (select auth.uid())
        and p.role = 'author'
        and p.status = 'active'
    )
  )
);

create policy "chapters_update"
on public.chapters for update to authenticated
using (
  public.is_active_admin()
  or (
    status in ('draft', 'rejected')
    and exists (
      select 1
      from public.manga_series s
      join public.profiles p on p.id = s.creator_id
      where s.id = chapters.series_id
        and s.creator_id = (select auth.uid())
        and p.role = 'author'
        and p.status = 'active'
    )
  )
)
with check (
  public.is_active_admin()
  or (
    status in ('draft', 'pending', 'rejected')
    and exists (
      select 1
      from public.manga_series s
      join public.profiles p on p.id = s.creator_id
      where s.id = chapters.series_id
        and s.creator_id = (select auth.uid())
        and p.role = 'author'
        and p.status = 'active'
    )
  )
);

create policy "chapters_delete"
on public.chapters for delete to authenticated
using (public.is_active_admin());

-- 6. manga_series
drop policy if exists "active admin manages manga_series" on public.manga_series;
drop policy if exists "authors create own draft series" on public.manga_series;
drop policy if exists "public read published series" on public.manga_series;
drop policy if exists "authors update own draft series" on public.manga_series;
drop policy if exists "manga_series_select_anon" on public.manga_series;
drop policy if exists "manga_series_select_auth" on public.manga_series;
drop policy if exists "manga_series_insert" on public.manga_series;
drop policy if exists "manga_series_update" on public.manga_series;
drop policy if exists "manga_series_delete" on public.manga_series;

create policy "manga_series_select_anon"
on public.manga_series for select to anon
using (publication_status = 'published');

create policy "manga_series_select_auth"
on public.manga_series for select to authenticated
using (
  publication_status = 'published'
  or creator_id = (select auth.uid())
  or public.is_active_admin()
);

create policy "manga_series_insert"
on public.manga_series for insert to authenticated
with check (
  public.is_active_admin()
  or (
    creator_id = (select auth.uid())
    and publication_status = 'draft'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'author' and p.status = 'active'
    )
  )
);

create policy "manga_series_update"
on public.manga_series for update to authenticated
using (
  public.is_active_admin()
  or (
    creator_id = (select auth.uid())
    and publication_status in ('draft', 'rejected')
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'author' and p.status = 'active'
    )
  )
)
with check (
  public.is_active_admin()
  or (
    creator_id = (select auth.uid())
    and publication_status in ('draft', 'pending', 'rejected')
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'author' and p.status = 'active'
    )
  )
);

create policy "manga_series_delete"
on public.manga_series for delete to authenticated
using (public.is_active_admin());

-- 7. notifications
drop policy if exists "users read own notifications" on public.notifications;
drop policy if exists "users update own notifications" on public.notifications;

create policy "users read own notifications"
on public.notifications for select to authenticated
using (user_id = (select auth.uid()));

create policy "users update own notifications"
on public.notifications for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- 8. novel_chapters
drop policy if exists "active admin manages novel_chapters" on public.novel_chapters;
drop policy if exists "authors create own draft novel chapters" on public.novel_chapters;
drop policy if exists "public read free published novels" on public.novel_chapters;
drop policy if exists "authors update own draft novel chapters" on public.novel_chapters;
drop policy if exists "novel_chapters_select_anon" on public.novel_chapters;
drop policy if exists "novel_chapters_select_auth" on public.novel_chapters;
drop policy if exists "novel_chapters_insert" on public.novel_chapters;
drop policy if exists "novel_chapters_update" on public.novel_chapters;
drop policy if exists "novel_chapters_delete" on public.novel_chapters;

create policy "novel_chapters_select_anon"
on public.novel_chapters for select to anon
using (
  status = 'published'
  and access_type = 'free'
  and exists (
    select 1 from public.manga_series s
    where s.id = novel_chapters.series_id and s.publication_status = 'published'
  )
);

create policy "novel_chapters_select_auth"
on public.novel_chapters for select to authenticated
using (
  public.is_active_admin()
  or (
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
    exists (
      select 1 from public.manga_series s
      where s.id = novel_chapters.series_id and s.creator_id = (select auth.uid())
    )
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'author' and p.status = 'active'
    )
  )
);

create policy "novel_chapters_insert"
on public.novel_chapters for insert to authenticated
with check (
  public.is_active_admin()
  or (
    status = 'draft'
    and exists (
      select 1
      from public.manga_series s
      join public.profiles p on p.id = s.creator_id
      where s.id = novel_chapters.series_id
        and s.creator_id = (select auth.uid())
        and p.role = 'author'
        and p.status = 'active'
    )
  )
);

create policy "novel_chapters_update"
on public.novel_chapters for update to authenticated
using (
  public.is_active_admin()
  or (
    status in ('draft', 'rejected')
    and exists (
      select 1
      from public.manga_series s
      join public.profiles p on p.id = s.creator_id
      where s.id = novel_chapters.series_id
        and s.creator_id = (select auth.uid())
        and p.role = 'author'
        and p.status = 'active'
    )
  )
)
with check (
  public.is_active_admin()
  or (
    status in ('draft', 'pending', 'rejected')
    and exists (
      select 1
      from public.manga_series s
      join public.profiles p on p.id = s.creator_id
      where s.id = novel_chapters.series_id
        and s.creator_id = (select auth.uid())
        and p.role = 'author'
        and p.status = 'active'
    )
  )
);

create policy "novel_chapters_delete"
on public.novel_chapters for delete to authenticated
using (public.is_active_admin());

-- 9. novel_library
drop policy if exists "active admin reads all novel libraries" on public.novel_library;
drop policy if exists "users read own novel library" on public.novel_library;
drop policy if exists "novel_library_select" on public.novel_library;

create policy "novel_library_select"
on public.novel_library for select to authenticated
using (user_id = (select auth.uid()) or public.is_active_admin());

-- 10. order_events
drop policy if exists "active admin manages order_events" on public.order_events;
drop policy if exists "users read own order events" on public.order_events;
drop policy if exists "order_events_select" on public.order_events;
drop policy if exists "order_events_insert" on public.order_events;
drop policy if exists "order_events_update" on public.order_events;
drop policy if exists "order_events_delete" on public.order_events;

create policy "order_events_select"
on public.order_events for select to authenticated
using (
  public.is_active_admin()
  or exists (
    select 1 from public.orders o
    where o.id = order_events.order_id and o.user_id = (select auth.uid())
  )
);

create policy "order_events_insert"
on public.order_events for insert to authenticated
with check (public.is_active_admin());

create policy "order_events_update"
on public.order_events for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

create policy "order_events_delete"
on public.order_events for delete to authenticated
using (public.is_active_admin());

-- 11. order_items
drop policy if exists "active admin reads all order items" on public.order_items;
drop policy if exists "users read own order items" on public.order_items;
drop policy if exists "order_items_select" on public.order_items;

create policy "order_items_select"
on public.order_items for select to authenticated
using (
  public.is_active_admin()
  or exists (
    select 1 from public.orders o
    where o.id = order_items.order_id and o.user_id = (select auth.uid())
  )
);

-- 12. orders
drop policy if exists "active admin reads all orders" on public.orders;
drop policy if exists "users read own orders" on public.orders;
drop policy if exists "orders_select" on public.orders;

create policy "orders_select"
on public.orders for select to authenticated
using (user_id = (select auth.uid()) or public.is_active_admin());

-- 13. products
drop policy if exists "active admin manages products" on public.products;
drop policy if exists "public read active products" on public.products;
drop policy if exists "products_select_anon" on public.products;
drop policy if exists "products_select_auth" on public.products;
drop policy if exists "products_insert" on public.products;
drop policy if exists "products_update" on public.products;
drop policy if exists "products_delete" on public.products;

create policy "products_select_anon"
on public.products for select to anon
using (status = 'active');

create policy "products_select_auth"
on public.products for select to authenticated
using (status = 'active' or public.is_active_admin());

create policy "products_insert"
on public.products for insert to authenticated
with check (public.is_active_admin());

create policy "products_update"
on public.products for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

create policy "products_delete"
on public.products for delete to authenticated
using (public.is_active_admin());

-- 14. profiles
drop policy if exists "active admin reads profiles" on public.profiles;
drop policy if exists "active users read own profile" on public.profiles;
drop policy if exists "profile read own" on public.profiles;
drop policy if exists "profiles_select" on public.profiles;

create policy "profiles_select"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.is_active_admin());

-- 15. reviews
drop policy if exists "active admin manages reviews" on public.reviews;
drop policy if exists "users create own reviews" on public.reviews;
drop policy if exists "users read visible reviews" on public.reviews;
drop policy if exists "reviews_select_anon" on public.reviews;
drop policy if exists "reviews_select_auth" on public.reviews;
drop policy if exists "reviews_insert" on public.reviews;
drop policy if exists "reviews_update" on public.reviews;
drop policy if exists "reviews_delete" on public.reviews;

create policy "reviews_select_anon"
on public.reviews for select to anon
using (status = 'visible');

create policy "reviews_select_auth"
on public.reviews for select to authenticated
using (status = 'visible' or user_id = (select auth.uid()) or public.is_active_admin());

create policy "reviews_insert"
on public.reviews for insert to authenticated
with check (user_id = (select auth.uid()) or public.is_active_admin());

create policy "reviews_update"
on public.reviews for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

create policy "reviews_delete"
on public.reviews for delete to authenticated
using (public.is_active_admin());

-- 16. user_library
drop policy if exists "active admin reads all user libraries" on public.user_library;
drop policy if exists "users read own library" on public.user_library;
drop policy if exists "user_library_select" on public.user_library;

create policy "user_library_select"
on public.user_library for select to authenticated
using (user_id = (select auth.uid()) or public.is_active_admin());

-- 17. Covering indexes on foreign keys flagged by Supabase Advisor
create index if not exists idx_analytics_history_product_id on public.analytics_history (product_id);
create index if not exists idx_audit_logs_user_id on public.audit_logs (user_id);
create index if not exists idx_author_applications_reviewed_by on public.author_applications (reviewed_by);
create index if not exists idx_author_applications_user_id on public.author_applications (user_id);
create index if not exists idx_cart_items_product_id on public.cart_items (product_id);
create index if not exists idx_chapter_comments_chapter_id on public.chapter_comments (chapter_id);
create index if not exists idx_chapter_comments_user_id on public.chapter_comments (user_id);
create index if not exists idx_inventory_movements_created_by on public.inventory_movements (created_by);
create index if not exists idx_inventory_movements_warehouse_id on public.inventory_movements (warehouse_id);
create index if not exists idx_manga_series_approved_by on public.manga_series (approved_by);
create index if not exists idx_manga_series_creator_id on public.manga_series (creator_id);
create index if not exists idx_notifications_user_id on public.notifications (user_id);
create index if not exists idx_operating_expenses_created_by on public.operating_expenses (created_by);
create index if not exists idx_order_events_created_by on public.order_events (created_by);
create index if not exists idx_order_items_product_id on public.order_items (product_id);
create index if not exists idx_product_chapters_chapter_id on public.product_chapters (chapter_id);
create index if not exists idx_product_novel_chapters_novel_chapter_id on public.product_novel_chapters (novel_chapter_id);
create index if not exists idx_product_variants_product_id on public.product_variants (product_id);
create index if not exists idx_products_category_id on public.products (category_id);
create index if not exists idx_purchase_order_items_product_id on public.purchase_order_items (product_id);
create index if not exists idx_purchase_order_items_purchase_order_id on public.purchase_order_items (purchase_order_id);
create index if not exists idx_purchase_orders_created_by on public.purchase_orders (created_by);
create index if not exists idx_purchase_orders_supplier_id on public.purchase_orders (supplier_id);
create index if not exists idx_reading_progress_chapter_id on public.reading_progress (chapter_id);
create index if not exists idx_reading_progress_series_id on public.reading_progress (series_id);
create index if not exists idx_refunds_order_item_id on public.refunds (order_item_id);
create index if not exists idx_reviews_product_id on public.reviews (product_id);
create index if not exists idx_reviews_series_id on public.reviews (series_id);
create index if not exists idx_sales_forecasts_product_id on public.sales_forecasts (product_id);
create index if not exists idx_series_follows_series_id on public.series_follows (series_id);
create index if not exists idx_user_library_order_item_id on public.user_library (order_item_id);
