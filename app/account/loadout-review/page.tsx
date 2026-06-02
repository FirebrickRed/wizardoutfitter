import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import LoadoutReviewItem from "@/app/ui/admin/loadout-review-item";

type PageProps = { searchParams: Promise<{ error?: string }> };

export default async function LoadoutReviewPage({ searchParams }: PageProps) {
  if (!(await isAdmin())) {
    const { error } = await searchParams;
    return (
      <div className="max-w-sm px-4 py-10">
        <h1 className="mb-3 text-2xl text-[#3C0000]">Review loadouts</h1>
        <form action="/api/admin/login" method="post" className="flex flex-col gap-3">
          <input type="hidden" name="next" value="/account/loadout-review" />
          <input
            type="password"
            name="password"
            placeholder="Admin password"
            autoFocus
            className="rounded border border-[#b4821b] bg-white px-3 py-2 text-[#3C0000]"
          />
          <button
            type="submit"
            className="rounded-lg border-2 border-[#b4821b] bg-[#3C0000] px-4 py-2 text-white hover:bg-[#7a2323]"
          >
            Sign in
          </button>
          {error && <p className="text-red-800">Incorrect password.</p>}
        </form>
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
        <h1 className="text-2xl text-[#3C0000]">
          Review loadouts <span className="text-stone-600">({loadouts.length} pending)</span>
        </h1>
        <form action="/api/admin/logout" method="post">
          <button type="submit" className="rounded border border-[#b4821b] px-3 py-1 text-sm text-[#3C0000] hover:bg-[#C4AC89]">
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
