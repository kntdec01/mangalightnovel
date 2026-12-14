# Manual Steps Required (Cannot Be Automated in Code)

These steps must be completed in the **Supabase Dashboard** or **Vercel Dashboard** because they are platform-level security or infrastructure settings.

## 1. Enable Leaked Password Protection (Supabase Auth)
- **Why:** Supabase Advisor (`auth_leaked_password_protection`) warns that leaked password protection is currently disabled.
- **Steps:**
  1. Open your Supabase project (`mangalightDB`, `lqgpcyejbzrdxlnvwgch`) in the Supabase Dashboard.
  2. Go to **Authentication → Sign In / Providers → Password security** (or **Authentication → Email → Password security**).
  3. Toggle **Enable Leaked Password Protection** (checks passwords against HaveIBeenPwned.org) to **ON** and save.

## 2. Configure Vercel Environment Variables
Ensure the following environment variables are set in Vercel (`mangalightnovel`) for Production & Preview:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` *(Server-only; used for signed reader URLs and storage uploads — never expose with `NEXT_PUBLIC_`)*
- `CRON_SECRET` *(Required to authorize `/api/cron/analytics` daily snapshot runs)*

## 3. Configure Vercel Cron Job
- `vercel.json` declares the daily `/api/cron/analytics` schedule (`0 2 * * *`).
- Confirm in **Vercel Dashboard → Project → Settings → Cron Jobs** that it is active on Production and that `CRON_SECRET` is set so Vercel's `Authorization: Bearer <CRON_SECRET>` header succeeds.

## 4. Custom Domain & Auth Redirect URLs (Optional / Production)
- If you attach a custom domain in Vercel, update **Supabase → Authentication → URL Configuration** (`Site URL` and `Redirect URLs`) to include `https://<your-domain>/auth/callback` and `https://<your-domain>/auth/confirm`.
