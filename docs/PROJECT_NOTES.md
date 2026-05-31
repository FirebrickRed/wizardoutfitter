# Wizard Outfitter — Project Notes

Working notes / roadmap so any session can resume with full context. Update as
things change.

> **Framework warning (see AGENTS.md):** this is Next.js 16.2.2 with breaking
> changes from training data. Read `node_modules/next/dist/docs/` before writing
> framework code. Path alias `@/*` → project root.

## Current state (what's built)

**Gear data is migrating Firestore → Supabase.** Reasons: Firestore free-tier
read quota (50k/day) was exhausted by one full read of the 4,200-doc `Hats`
collection, and its open-ended bonus map can't be range-queried. Postgres does
the filtering (the headline feature) natively.

- **Supabase schema** — `supabase/schema.sql` (run via dashboard SQL editor;
  idempotent). Tables:
  - `gear` — one row per item. Core columns (`name`, `type` = route slug, `school`,
    `level`) + 4 independent boolean flags + `pvp_rank`/`note` + `story_quest_id`
    (FK → existing `story_quests.id`, nullable) + JSONB `bonuses`/`obtained_by`/
    `equipment_set`/`selling_price` (display) + `source`/`created_at`/`updated_at`.
  - `gear_stat` — EAV `(gear_id, stat, value, unit)`; parsed numeric bonuses that
    power all numeric filters. Adding a filter = new stat slug, no schema change.
  - `search_gear(...)` SQL function — filtered + sorted + paginated query the app
    calls (filters, `p_sort`/`p_sort_stat`, `count(*) over()` for totals).
- **Existing Supabase tables (theirs):** `story_quests` (2098 rows: id int8, slug,
  display_name, world_slug, quest_giver, giver_location, turn_in_to, objectives,
  rewards, story_order) and `worlds` (17 rows: id, slug, display_name, story_order).
  `world_slug` links quests → worlds.
- **Data-access layer** (`lib/gear/`): `supabase-repository.ts` → `searchGear()`;
  `filter-params.ts` (URL filter helpers + stat catalog, dependency-free, shared by
  page/route/client); types in `types.ts`. The old Firestore repo
  (`firestore-repository.ts`, `index.ts` `gearRepository`/`getGearPage`) is now
  unused by the page — keep until migration is confirmed, then can be removed.
- **UI:** `app/backpack/[slot]/page.tsx` (server: first page + drawer-ready flex
  layout), `filter-bar.tsx` (name/level/school/Stats popover/Sort, URL-driven),
  `gear-infinite-list.tsx` (SSR first page + IntersectionObserver infinite scroll
  via `app/api/gear/route.ts`), `gear-card.tsx` (cycleable bonus/details faces;
  gold border, dark-red header w/ gold bottom border, light-red body, school icon
  on left). `pagination.tsx` is now unused (infinite scroll replaced it).
- **Header navs:** `primary-nav.tsx`, `section-nav.tsx` — active highlight, 3/4-height
  dividers that turn white on hover, full-height background.

**Env (`.env.local`, gitignored):** Firebase admin (`FIREBASE_PROJECT_ID`,
`FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`) + Supabase (`SUPABASE_URL`,
`SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` — a disposable key the user can
delete). The user adopted the modern publishable/secret key names (not anon/service_role).

**Scripts (`npm run ...`):** `check:firebase`, `check:supabase`, `seed:supabase`
(loads 7 real hats + ~90 generated demo items so the page is browsable now),
`migrate-to-supabase` (the real Firestore→Supabase migration).

## Pending data tasks

1. **Run the real migration** after the Firestore read quota resets:
   `node --env-file=.env.local scripts/migrate-to-supabase.mjs`. It reads each gear
   collection once, parses bonuses → `gear_stat`, and sets `story_quest_id` by
   slug-matching the scraped quest name. Replaces the demo seed. Reports the quest
   match rate (matching is partial — side quests aren't in `story_quests`).
2. **Migrate `BaseStats`** (Firestore collection; per-school docs like `BalanceSchool`,
   `DeathSchool`) into a new, better-named **`base_stats`** table — its own table, NOT
   bolted onto gear. **Inspect its real structure first** (likely per-school, per-level
   base values such as max health). Used to compute a wizard's base stats from
   school + level. Add to `schema.sql` + the migration script once structure is known.
3. After migration, **tune the stat-catalog labels** in `filter-params.ts` to the stat
   slugs that actually appear in the real data.

## Left "wizard" drawer — BUILT (localStorage v1)

Done: `lib/wizards/types.ts`, `lib/wizards/use-wizards.ts` (localStorage store via
`useSyncExternalStore`, SSR-safe), `app/ui/wizards/wizard-drawer.tsx`. Mounted in the
**root layout** (`app/layout.tsx`) so it's **app-wide**, not just backpack.

**App shell (root layout):** `<body>` is `h-screen flex flex-col overflow-hidden`;
header + drawer stay put and only `<main>` scrolls — so navs and drawer are effectively
sticky. The gear **filter bar is `sticky top-0`** within the scroll area (alternative
idea floated: minimize-to-the-right on scroll — not built).

Drawer: brown `#896646` (matches nav); wizard cards + create form are light brown
`#C4AC89` with dark text. Collapsed = school-icon rail (active wizard icon larger than
others and the "+") + circular "+" at the bottom. Expanded = wizard list; selected
wizard expands to show Equipped + Stats placeholders. Create form (pinned bottom) uses
school **icon buttons** + ♀/♂ gender toggles (optional). Delete uses an **inline confirm**.
**Equip loop done:** gear cards have an Equip button (equips the item to the active
wizard's slot = item Type); the selected wizard's drawer panel lists equipped gear per
slot (with unequip ×) and sums the **gear** bonus contribution (`lib/wizards/stats.ts`).
Equipped gear is stored on the wizard in localStorage.
**Still TODO:** **base** stats (from level/school) added on top of the gear sum — needs
the `base_stats` migration; editing a wizard; possibly move delete to an account page. Spec below.

### Original spec
A collapsible left drawer for managing wizards to gear up. **localStorage first**
(no accounts yet); later moves to Supabase when auth is added.

**A wizard has:** `name`, `school`, `level`, and **optional `gender`** (some items
differ in appearance by gender — appearance-swap itself is a stretch goal; just
store the field for now). Generate a client-side `id`.

**Drawer behavior:**
- Open/close toggle.
- **Collapsed:** a vertical rail of the **school icon** of each created wizard
  (reuse `schoolIcon()` from `lib/gear/types`). Below the last wizard, a **circular
  "+" icon** that opens the create form.
- **Expanded:** each wizard shows school + name + level; (future) what's equipped.
  At the **bottom**, a "Create wizard" button + form with the fields above.

**Implementation plan (suggested):**
- `lib/wizards/types.ts` — `Wizard` type.
- `lib/wizards/storage.ts` or a client `WizardProvider` context — persist to
  localStorage keys e.g. `wizardoutfitter.wizards` (array) + `…activeWizardId`.
  CRUD + select-active.
- `app/ui/wizards/wizard-drawer.tsx` (client) — collapsed rail / expanded panel /
  create form; reuse `schoolIcon()` and the theme (gold border, dark/light red).
- **Mount in `app/backpack/layout.tsx`** (not the page) so it persists across
  category navigation. The page's flex row already reserves a left slot — decide
  whether the drawer lives in the layout wrapping the page, and have content shift
  right when expanded.
- "Equipped" display + base-stats readout are future (tie into loadouts + the
  `base_stats` table). Leave a placeholder.

## Loadouts page (`/loadouts`) — community outfits (not built)

Community-shared **full outfits**: a player posts a complete loadout (hat/robe/boots/
wand/athame/amulet/ring/deck/pet/mount) tied to a level/school — "at level 100 this is
what I use" — for others to browse. Reuses the same slot shape as the drawer's `equipped`.

**Section-nav (from mockups), split left/right like the primary nav:**
- Left (browse community by purpose): **Stats** (stat-optimized builds) · **Style** (cosmetic/fashion).
- Right (personal): **Saved** (bookmarked community loadouts) · **Mine** (loadouts you authored).
- Names are flexible — alternatives: Style→Fashion, Saved→Favorites, Mine→My Builds.

**Save-a-build:** save a wizard's current equipped setup as a named build to experiment and
return to; appears under **Mine**. localStorage first; Supabase when shareable / accounts exist.
Flow: wizard drawer (live gear) → "save build" → named build under Mine → optionally publish to
the community browse.

**Route cleanup when building:** primary nav uses `/loadouts` (plural) but `loadoutLinks` use
`/loadout/*` (singular) and Header checks segment `"loadout"` — standardize these.

## Deploy

Target: **Netlify** (the user's portfolio is already hosted there), served at the subdomain
**wizardoutfitter.jessicakirby.com**. Repo: `github.com/FirebrickRed/wizardoutfitter` (branch `rewrite`).
- Deploy as a **separate Netlify site** from the repo. Netlify auto-detects Next.js and uses its
  Next runtime (`@netlify/plugin-nextjs`) for SSR / route handlers / server components — no
  `netlify.toml` strictly required (can add one to pin settings).
- Env vars (Site settings → Environment variables): `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` only.
  Do NOT add `SUPABASE_SECRET_KEY` (migration scripts only) or Firebase creds.
- Subdomain: since jessicakirby.com is on Netlify, add `wizardoutfitter.jessicakirby.com` as a
  custom domain on the new site (Netlify DNS / CNAME).
- Caveats: Next 16 is brand new — do an early test deploy to confirm Netlify's Next runtime
  handles it. Shows demo seed data until the real migration; Supabase free tier pauses after ~1 week idle.
- Before a public launch: real gear migration + styling polish (+ stat icons when assets exist).

## Further out

- **Accounts + auth** (Supabase Auth): migrate localStorage wizards to a Supabase
  table; gate per-user data with RLS.
- **Gear submission flow:** users upload a gear photo → parsed → admin approves →
  enters `gear`. Schema already forward-compat (`source`, timestamps, JSONB). Adds a
  `gear_submission` table + Storage + RLS.
- **Crafting recipes:** own `recipe` table (crafts_gear_id, source, reagents) shown
  inline on the item — deferred until core works and real recipe data is confirmed.
- Remove the unused Firestore gear path + `pagination.tsx` after migration is verified.
