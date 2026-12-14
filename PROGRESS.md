# Loxada Books — Master Remediation Progress

Last updated: 2026-12-14

## Phase 0 — Audit (Read-Only)
- **Status:** `done`
- **Files changed:** None (read-only audit)
- **Migrations applied:** None
- **Tests run & results:** Audited all `/app` routes (26 App Router routes/actions), 35 `public` schema tables, and 6 RPCs (`checkout_order`, `advance_order`, `confirm_order_payment`, `review_series`, `review_chapter`, `review_author_application`). Baseline `npm run build` passed.
- **What remains:** N/A

## Phase 1 — Security
- **Status:** `done`
- **Files changed:**
  - `supabase/migrations/20261217000100_security_hardening.sql`
  - `supabase/tests/phase1_role_security.sql`
  - `lib/supabase/proxy.ts`
  - `lib/auth/roles.ts`
  - `MANUAL_STEPS.md`
- **Migrations applied:** `20261217000100_security_hardening` (`security_hardening`)
- **Tests run & results:**
  - Executed `supabase/tests/phase1_role_security.sql` inside a rolled-back transaction: reader calls to `review_series`, `review_chapter`, `advance_order` rejected with `forbidden`; author restricted to own drafts and blocked from direct publish; admin RPCs succeeded.
  - `npm run build` passed.
- **What remains:** Manual toggle of Leaked Password Protection in Supabase Auth Dashboard (recorded in `MANUAL_STEPS.md`).

## Phase 2 — RLS Performance
- **Status:** `done`
- **Files changed:**
  - `supabase/migrations/20261217000200_rls_performance_and_indexes.sql`
  - `PROGRESS.md`
- **Migrations applied:** `20261217000200_rls_performance_and_indexes` (`rls_performance_and_indexes`)
- **Tests run & results:**
  - Supabase `get_issues` verified **0 `auth_rls_initplan`** warnings (down from 18), **0 `multiple_permissive_policies`** warnings (down from 27), and **0 `unindexed_foreign_keys`** notices (down from 31).
  - Before/after SQL visibility comparison across `guest`, `reader`, `author`, and `admin` matched identically (`admin: 40/30/147/3548/1006`, `author: 40/30/147/0/1`, `reader: 40/30/147/0/1`, `guest: 40/30/147/0/0`).
  - Phase 1 role security SQL test re-run and passed.
  - `npm run build` passed.
- **What remains:** Phases 3–9.

## Phase 3 — Catalog & Content Data
- **Status:** `done`
- **Files changed:**
  - `supabase/migrations/20261217000300_catalog_categories_suppliers_variants.sql`
  - `supabase/seed/01_catalog_seed.sql`
  - `app/shop/page.tsx`
  - `PROGRESS.md`
- **Migrations applied:** `20261217000300_catalog_categories_suppliers_variants` (`catalog_categories_suppliers_variants`)
- **Tests run & results:**
  - Verified GATE: 10 categories (all with `slug`), 4 suppliers, 3 warehouses, 80 product variants, 0 products without `category_id`, 0 products without a variant, 0 `manga_series` without `category_id`.
  - Re-ran seed inserts (`ON CONFLICT DO NOTHING`) and confirmed identical row counts (no duplicates).
  - `npm run build` passed.
- **What remains:** Phases 4–9.

## Phase 4 — Reader Content & Access Logic
- **Status:** `not started`

## Phase 5 — Social & Notifications
- **Status:** `not started`

## Phase 6 — Admin, Orders & Analytics
- **Status:** `not started`

## Phase 7 — Auth Polish
- **Status:** `not started`

## Phase 8 — Demo Data Cleanup / Flagging
- **Status:** `not started`

## Phase 9 — Quality, Tests & Docs
- **Status:** `not started`
