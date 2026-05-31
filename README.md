This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Gear data layer (Firebase → Supabase)

Gear data is read through a repository abstraction so the database can be
swapped without touching pages.

```
lib/
  firebase/admin.ts          Admin SDK singleton (server-only)
  gear/
    types.ts                 GearItem / School types, slug↔type maps
    repository.ts            GearRepository interface (the contract)
    firestore-repository.ts  Firestore implementation
    index.ts                 exports the active repo + types
```

Pages import `gearRepository` from `@/lib/gear` and call `listBySlot(slot)` /
`getById(id)` — they never import Firebase directly.

### Setup

1. Firebase console → Project settings → Service accounts → **Generate new
   private key**.
2. Copy `.env.example` → `.env.local` and fill in `FIREBASE_PROJECT_ID`,
   `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` (one line, quoted, keep
   the `\n` sequences).
3. Verify the connection and inspect your data:
   ```bash
   npm run check:firebase
   ```

**Data model:** one Firestore collection per gear category (`Hats`, `Boots`,
`Robes`, …), where each document is a gear item. Route slugs map to collection
names in `SLOT_TO_COLLECTION` (`lib/gear/types.ts`). Non-gear collections
(`BaseStats`, `Users`, …) are intentionally outside this layer. The
`check:firebase` script prints each collection with sample documents.

### Caching

`gearRepository` (in `lib/gear/index.ts`) wraps the active repository in
`unstable_cache` with a 24h revalidate. Results are cached across requests, so a
collection is read from Firebase at most ~once per category per day regardless
of traffic. The cache lives at the repository boundary, so it is
database-agnostic and keeps working unchanged after a Supabase swap.

After editing gear data, refresh the cache on demand:

```ts
import { revalidateTag } from "next/cache";
import { gearTag } from "@/lib/gear";

revalidateTag("gear");          // refresh all categories
revalidateTag(gearTag("hats")); // refresh just Hats
```

Tune the window via `REVALIDATE_SECONDS` in `lib/gear/index.ts`.

### Cost / free tier

The Firebase **Spark (free)** plan allows ~50,000 document reads/day, 20,000
writes/day, 1 GiB stored, and 10 GiB/month egress. Notes:

- **Reads are the constraint.** Each gear item returned counts as one read.
  Reading a whole category collection per page view would burn the daily quota
  in a few dozen views — the caching above is what prevents this.
- **Spark cannot bill you.** Hitting a quota returns errors until the next
  daily reset; charges are only possible after upgrading to the **Blaze** plan.
- **Budget alerts require Blaze** (Google Cloud Billing → Budgets & alerts). If
  you upgrade, set a low budget alert immediately.
- **Monitor usage** in the Firebase console → Firestore Database → **Usage**
  tab, or Google Cloud → Monitoring (you can alert on the
  `firestore.googleapis.com/document/read_count` metric).
- **Bulk imports count as writes.** Importing the full gear catalog can approach
  the 20k/day write limit — batch imports across days if needed.

### Migrating to Supabase later

1. Add `lib/gear/supabase-repository.ts` implementing `GearRepository`.
2. Change the one export in `lib/gear/index.ts` to point at it.

Nothing in `app/` changes. Note that querying the open-ended `Bonuses` map —
awkward in Firestore — becomes straightforward in Postgres with a `JSONB`
column and a GIN index, which is the main reason the abstraction is worth
keeping.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
