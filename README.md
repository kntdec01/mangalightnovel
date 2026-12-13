# Loxada Books — Manga & Light Novels

Next.js + Supabase web application for Loxada Books (manga & light novel reading, creator studio, bookstore, and admin operations).

## Local development

```powershell
npm install
Copy-Item .env.example .env.local
```

Set your Supabase credentials in `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (server-only, used for signed chapter page URLs and cover/page uploads)

Then run:

```powershell
npm run dev
npm run build
npm start
```

## Supabase migrations

Migrations live in `supabase/migrations/` in chronological order and are safe to apply repeatedly.
