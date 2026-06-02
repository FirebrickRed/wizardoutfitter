import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import LoadoutReviewItem from "@/app/ui/admin/loadout-review-item";

type PageProps = { searchParams: Promise<{ error?: string }> };

export default async function LoadoutReviewPage({ searchParams }: PageProps) {
  if (!(await isAdmin())) {
    const { error } = await searchParams;
    return (
      <div className="px-4 py-10">
        <div className="max-w-sm rounded-xl border border-gold/60 bg-parchment p-6 shadow-md">
          <h1 className="font-display mb-3 text-3xl text-ink">Review loadouts</h1>
          <form action="/api/admin/login" method="post" className="flex flex-col gap-3">
            <input type="hidden" name="next" value="/account/loadout-review" />
            <input
              type="password"
              name="password"
              placeholder="Admin password"
              autoFocus
              className="rounded-md border border-gold/70 bg-white px-3 py-2 text-ink"
            />
            <button
              type="submit"
              className="rounded-md border border-gold/60 bg-rust px-4 py-2 font-display tracking-wide text-white transition-[background-color,transform] duration-150 hover:bg-ink active:scale-95 active:bg-ink"
            >
              Sign in
            </button>
            {error && <p className="text-red-800">Incorrect password.</p>}
          </form>
        </div>
      </div>
    );
  }

  const { data } = await getSupabaseAdmin()
    .from("loadout")
    .select("id, title, author, school, level, kind, items, note")
    .eq("status", "pending")
    .order("created_at", { ascending: true });
  const loadouts = data ?? [];

  return (
    <div className="px-4 py-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="font-display text-3xl text-ink">
          Review loadouts <span className="text-base text-bark-dark">({loadouts.length} pending)</span>
        </h1>
        <form action="/api/admin/logout" method="post">
          <button type="submit" className="rounded-md border border-gold bg-parchment px-3 py-1 text-sm text-ink transition-colors hover:bg-sand">
            Sign out
          </button>
        </form>
      </div>

      {loadouts.length === 0 ? (
        <p className="text-stone-700">No pending loadouts. 🎉</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {loadouts.map((l) => (
            <LoadoutReviewItem key={l.id} loadout={l} />
          ))}
        </div>
      )}
    </div>
  );
}
