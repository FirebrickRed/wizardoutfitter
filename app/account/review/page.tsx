import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin, SUBMISSIONS_BUCKET } from "@/lib/supabase/admin";
import ReviewItem from "@/app/ui/admin/review-item";

type PageProps = { searchParams: Promise<{ error?: string }> };

export default async function ReviewPage({ searchParams }: PageProps) {
  // ── Password gate ──────────────────────────────────────────────────────────
  if (!(await isAdmin())) {
    const { error } = await searchParams;
    return (
      <div className="px-4 py-10">
        <div className="max-w-sm rounded-xl border border-gold/60 bg-parchment p-6 shadow-md">
          <h1 className="font-display mb-3 text-3xl text-ink">Admin review</h1>
          <form action="/api/admin/login" method="post" className="flex flex-col gap-3">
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

  // ── Pending submissions + signed screenshot URLs ─────────────────────────────
  const supabase = getSupabaseAdmin();
  const { data: subs } = await supabase
    .from("gear_submission")
    .select("id, note, image_path, parsed, created_at")
    .eq("status", "pending")
    .order("created_at", { ascending: true });

  const items = await Promise.all(
    (subs ?? []).map(async (s) => {
      let imageUrl: string | null = null;
      if (s.image_path) {
        const { data } = await supabase.storage
          .from(SUBMISSIONS_BUCKET)
          .createSignedUrl(s.image_path, 3600);
        imageUrl = data?.signedUrl ?? null;
      }
      return {
        id: s.id as number,
        note: (s.note as string | null) ?? null,
        imageUrl,
        parsed: (s.parsed as Record<string, unknown> | null) ?? null,
      };
    }),
  );

  return (
    <div className="px-4 py-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="font-display text-3xl text-ink">
          Review submissions <span className="text-base text-bark-dark">({items.length} pending)</span>
        </h1>
        <form action="/api/admin/logout" method="post">
          <button type="submit" className="rounded-md border border-gold bg-parchment px-3 py-1 text-sm text-ink transition-colors hover:bg-sand">
            Sign out
          </button>
        </form>
      </div>

      {items.length === 0 ? (
        <p className="text-stone-700">No pending submissions. 🎉</p>
      ) : (
        <div className="flex flex-col gap-6">
          {items.map((item) => (
            <ReviewItem key={item.id} submission={item} />
          ))}
        </div>
      )}
    </div>
  );
}
