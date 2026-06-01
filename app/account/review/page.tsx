import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin, SUBMISSIONS_BUCKET } from "@/lib/supabase/admin";
import ReviewItem from "@/app/ui/admin/review-item";

type PageProps = { searchParams: Promise<{ error?: string }> };

export default async function ReviewPage({ searchParams }: PageProps) {
  // ── Password gate ──────────────────────────────────────────────────────────
  if (!(await isAdmin())) {
    const { error } = await searchParams;
    return (
      <div className="max-w-sm px-4 py-10">
        <h1 className="mb-3 text-2xl text-[#3C0000]">Admin review</h1>
        <form action="/api/admin/login" method="post" className="flex flex-col gap-3">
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
        <h1 className="text-2xl text-[#3C0000]">
          Review submissions <span className="text-stone-600">({items.length} pending)</span>
        </h1>
        <form action="/api/admin/logout" method="post">
          <button type="submit" className="rounded border border-[#b4821b] px-3 py-1 text-sm text-[#3C0000] hover:bg-[#C4AC89]">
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
