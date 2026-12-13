-- Remove legacy broad storage access and make the application policies reliably re-runnable.

update storage.buckets set public = false where id in ('loxada-pages','loxada-digital');
update storage.buckets set public = true where id = 'loxada-covers';

drop policy if exists "Public can view Loxada chapter pages" on storage.objects;
drop policy if exists "public read loxada pages" on storage.objects;
drop policy if exists "public read pages" on storage.objects;
drop policy if exists "Authenticated users upload Loxada pages" on storage.objects;
drop policy if exists "Authenticated users upload Loxada covers" on storage.objects;
drop policy if exists "Public can view Loxada covers" on storage.objects;
drop policy if exists "public read loxada covers" on storage.objects;

create policy "public read loxada covers"
on storage.objects for select to anon, authenticated
using (bucket_id = 'loxada-covers');

drop policy if exists "active users read own profile" on public.profiles;
create policy "active users read own profile"
on public.profiles for select to authenticated
using (id = auth.uid());
grant select on public.profiles to authenticated;
revoke insert, update, delete on public.profiles from anon, authenticated;

create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
      and p.status = 'active'
  );
$$;
revoke all on function public.is_active_admin() from public, anon;
grant execute on function public.is_active_admin() to anon, authenticated;

drop policy if exists "active admin reads profiles" on public.profiles;
create policy "active admin reads profiles"
on public.profiles for select to authenticated
using (public.is_active_admin());

drop policy if exists "active admin manages categories" on public.categories;
create policy "active admin manages categories" on public.categories for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages suppliers" on public.suppliers;
create policy "active admin manages suppliers" on public.suppliers for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages warehouses" on public.warehouses;
create policy "active admin manages warehouses" on public.warehouses for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages products" on public.products;
create policy "active admin manages products" on public.products for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages product variants" on public.product_variants;
create policy "active admin manages product variants" on public.product_variants for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages series" on public.manga_series;
create policy "active admin manages series" on public.manga_series for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages chapters" on public.chapters;
create policy "active admin manages chapters" on public.chapters for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages chapter pages" on public.chapter_pages;
create policy "active admin manages chapter pages" on public.chapter_pages for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages novel chapters" on public.novel_chapters;
create policy "active admin manages novel chapters" on public.novel_chapters for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages author applications" on public.author_applications;
create policy "active admin manages author applications" on public.author_applications for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages product chapters" on public.product_chapters;
create policy "active admin manages product chapters" on public.product_chapters for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages product novel chapters" on public.product_novel_chapters;
create policy "active admin manages product novel chapters" on public.product_novel_chapters for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages order events" on public.order_events;
create policy "active admin manages order events" on public.order_events for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages refunds" on public.refunds;
create policy "active admin manages refunds" on public.refunds for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages inventory movements" on public.inventory_movements;
create policy "active admin manages inventory movements" on public.inventory_movements for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages purchase orders" on public.purchase_orders;
create policy "active admin manages purchase orders" on public.purchase_orders for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages purchase order items" on public.purchase_order_items;
create policy "active admin manages purchase order items" on public.purchase_order_items for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages expenses" on public.operating_expenses;
create policy "active admin manages expenses" on public.operating_expenses for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages sales targets" on public.sales_targets;
create policy "active admin manages sales targets" on public.sales_targets for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages sales forecasts" on public.sales_forecasts;
create policy "active admin manages sales forecasts" on public.sales_forecasts for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages analytics history" on public.analytics_history;
create policy "active admin manages analytics history" on public.analytics_history for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin manages audit logs" on public.audit_logs;
create policy "active admin manages audit logs" on public.audit_logs for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin moderates reviews" on public.reviews;
create policy "active admin moderates reviews" on public.reviews for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());
drop policy if exists "active admin moderates comments" on public.chapter_comments;
create policy "active admin moderates comments" on public.chapter_comments for all to authenticated
using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "active admin reads all orders" on public.orders;
create policy "active admin reads all orders" on public.orders for select to authenticated
using (public.is_active_admin());
drop policy if exists "active admin reads all order items" on public.order_items;
create policy "active admin reads all order items" on public.order_items for select to authenticated
using (public.is_active_admin());
drop policy if exists "active admin reads all user libraries" on public.user_library;
create policy "active admin reads all user libraries" on public.user_library for select to authenticated
using (public.is_active_admin());
drop policy if exists "active admin reads all novel libraries" on public.novel_library;
create policy "active admin reads all novel libraries" on public.novel_library for select to authenticated
using (public.is_active_admin());

drop policy if exists "users manage own cart" on public.cart_items;
create policy "users manage own cart" on public.cart_items for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "users read own orders" on public.orders;
create policy "users read own orders" on public.orders for select to authenticated
using (user_id = auth.uid());
drop policy if exists "users read own order items" on public.order_items;
create policy "users read own order items" on public.order_items for select to authenticated
using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
drop policy if exists "users read own library" on public.user_library;
create policy "users read own library" on public.user_library for select to authenticated
using (user_id = auth.uid());
drop policy if exists "users read own novel library" on public.novel_library;
create policy "users read own novel library" on public.novel_library for select to authenticated
using (user_id = auth.uid());
drop policy if exists "users manage own follows" on public.series_follows;
create policy "users manage own follows" on public.series_follows for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "users manage own progress" on public.reading_progress;
create policy "users manage own progress" on public.reading_progress for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "users read own notifications" on public.notifications;
create policy "users read own notifications" on public.notifications for select to authenticated
using (user_id = auth.uid());
drop policy if exists "users update own notifications" on public.notifications;
create policy "users update own notifications" on public.notifications for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "users manage own reader prefs" on public.user_reader_preferences;
create policy "users manage own reader prefs" on public.user_reader_preferences for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "users submit own author applications" on public.author_applications;
create policy "users submit own author applications" on public.author_applications for insert to authenticated
with check (user_id = auth.uid() and status = 'pending');
drop policy if exists "users read own author applications" on public.author_applications;
create policy "users read own author applications" on public.author_applications for select to authenticated
using (user_id = auth.uid());
drop policy if exists "users create own comments" on public.chapter_comments;
create policy "users create own comments" on public.chapter_comments for insert to authenticated
with check (user_id = auth.uid() and status = 'visible');
drop policy if exists "users read visible comments" on public.chapter_comments;
create policy "users read visible comments" on public.chapter_comments for select to anon, authenticated
using (status = 'visible' or user_id = auth.uid());
drop policy if exists "users create own reviews" on public.reviews;
create policy "users create own reviews" on public.reviews for insert to authenticated
with check (user_id = auth.uid());
drop policy if exists "users read visible reviews" on public.reviews;
create policy "users read visible reviews" on public.reviews for select to anon, authenticated
using (status = 'visible' or user_id = auth.uid());

drop policy if exists "authors create own draft series" on public.manga_series;
create policy "authors create own draft series" on public.manga_series for insert to authenticated
with check (
  creator_id = auth.uid() and publication_status = 'draft'
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'author' and p.status = 'active')
);
drop policy if exists "authors update own draft series" on public.manga_series;
create policy "authors update own draft series" on public.manga_series for update to authenticated
using (
  creator_id = auth.uid() and publication_status in ('draft','rejected')
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'author' and p.status = 'active')
)
with check (
  creator_id = auth.uid() and publication_status in ('draft','pending','rejected')
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'author' and p.status = 'active')
);
drop policy if exists "authors create own draft chapters" on public.chapters;
create policy "authors create own draft chapters" on public.chapters for insert to authenticated
with check (
  status = 'draft' and exists (
    select 1 from public.manga_series s join public.profiles p on p.id = s.creator_id
    where s.id = series_id and s.creator_id = auth.uid() and p.role = 'author' and p.status = 'active'
  )
);
drop policy if exists "authors update own draft chapters" on public.chapters;
create policy "authors update own draft chapters" on public.chapters for update to authenticated
using (
  status in ('draft','rejected') and exists (
    select 1 from public.manga_series s join public.profiles p on p.id = s.creator_id
    where s.id = series_id and s.creator_id = auth.uid() and p.role = 'author' and p.status = 'active'
  )
)
with check (
  status in ('draft','pending','rejected') and exists (
    select 1 from public.manga_series s join public.profiles p on p.id = s.creator_id
    where s.id = series_id and s.creator_id = auth.uid() and p.role = 'author' and p.status = 'active'
  )
);

drop policy if exists "public read published chapters" on public.chapters;
create policy "public read published chapters" on public.chapters for select to anon, authenticated
using (
  (status = 'published' and exists (
    select 1 from public.manga_series s
    where s.id = chapters.series_id and s.publication_status = 'published'
  ))
  or (
    exists (select 1 from public.manga_series s where s.id = chapters.series_id and s.creator_id = auth.uid())
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'author' and p.status = 'active')
  )
  or public.is_active_admin()
);
drop policy if exists "read accessible manga pages" on public.chapter_pages;
create policy "read accessible manga pages" on public.chapter_pages for select to anon, authenticated
using (
  exists (
    select 1 from public.chapters c
    join public.manga_series s on s.id = c.series_id
    where c.id = chapter_pages.chapter_id
      and (
        (c.status = 'published' and s.publication_status = 'published'
          and (c.access_type = 'free' or exists (
            select 1 from public.user_library ul where ul.chapter_id = c.id and ul.user_id = auth.uid()
          )))
        or (s.creator_id = auth.uid() and exists (
          select 1 from public.profiles p where p.id = auth.uid() and p.role = 'author' and p.status = 'active'
        ))
        or public.is_active_admin()
      )
  )
);
drop policy if exists "public read free published novels" on public.novel_chapters;
drop policy if exists "public read published novels" on public.novel_chapters;
create policy "public read free published novels" on public.novel_chapters for select to anon, authenticated
using (
  (status = 'published' and access_type = 'free' and exists (
    select 1 from public.manga_series s
    where s.id = novel_chapters.series_id and s.publication_status = 'published'
  ))
  or (exists (
    select 1 from public.manga_series s where s.id = novel_chapters.series_id and s.creator_id = auth.uid()
  ) and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'author' and p.status = 'active'
  ))
  or public.is_active_admin()
);
