# Wizard Outfitter

A gear database and loadout companion for [Wizard101](https://www.wizard101.com/) —
browse gear, filter by the stats that matter, build wizards, and share community
loadouts. Pre-alpha.

## Stack

- **Next.js 16** (App Router) + **React 19** + **TypeScript**
- **Supabase** (Postgres) for gear data, base stats, submissions, and loadouts
- **Tailwind CSS v4** — palette defined as theme tokens in `app/globals.css`
- Fonts via `next/font`: **Luckiest Guy** (display) + **Nunito** (body)
- Hosted on **Netlify**

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev                  # http://localhost:3000
```

### Environment variables

Only four are needed at runtime (all server-side — none are `NEXT_PUBLIC_`, so
nothing is exposed to the browser):

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Public read access (gear browsing, search) |
| `SUPABASE_SECRET_KEY` | Server-only writes/admin (submissions, approvals) — **secret** |
| `ADMIN_PASSWORD` | Gates the admin review pages — **secret** |

`FIREBASE_*` vars are only used by the one-off migration scripts, not the app.

## Project structure

```
app/
  page.tsx                 Landing
  backpack/[slot]/         Gear browser (filters + infinite scroll, per category)
  loadouts/[tab]/          Community loadouts (Stats/Style/Saved/Mine)
  account/                 Submit gear, admin review pages, your submissions
  api/                     Route handlers (gear, submit, admin, base-stats, …)
  ui/                      Header/nav, gear cards, wizard drawer, admin forms
lib/
  gear/                    GearItem types, Supabase repository, filter helpers
  supabase/                server (publishable) + admin (secret) clients
  wizards/                 localStorage-backed wizard store + stat math
  admin-auth.ts            httpOnly-cookie admin check
supabase/                  SQL: schema, base_stats, gear_submission, loadout
scripts/                   Migration / inspection scripts (run with --env-file)
```

Gear data is read through `lib/gear/supabase-repository.ts` (`searchGear`), which
calls the `search_gear` Postgres function — filtering, sorting, and pagination
all happen in the DB, so each request reads only the page it returns.

### Data model (Supabase)

- `gear` — one row per item; open-ended stats live in a `bonuses` JSONB column.
- `gear_stat` — flattened `(gear_id, stat, value, unit)` rows powering filtering.
- `base_stats` — per school + level base stats for wizard totals.
- `gear_submission` — pending → approved/rejected photo submissions.
- `loadout` — community loadouts (same review flow).

SQL for each lives in `supabase/*.sql` (run in the Supabase SQL editor).

## Contributing gear

Anyone can submit a screenshot of an item's tooltip at `/account/submit`
(client-side OCR pre-fills the form). Submissions stay **pending** until an admin
reviews and approves them at `/account/review` — nothing reaches the `gear`
table automatically.

## Scripts

```bash
npm run dev            # dev server
npm run build          # production build
npm run lint           # eslint
npm run check:supabase # verify connection + schema
npm run seed:supabase  # seed sample data
```

One-off data migrations live in `scripts/` (e.g. `migrate-power-pip.mjs`) and run
with `node --env-file=.env.local scripts/<name>.mjs`.

## Deploy (Netlify)

1. Connect the repo; Netlify auto-detects Next.js (build command `next build`).
2. Add the four environment variables above under **Site configuration →
   Environment variables** (mark the secret ones as secret).
3. Ensure **Node 20+** (`NODE_VERSION = 20` if needed), then deploy. Env vars are
   applied at deploy time, so re-deploy after changing them.
