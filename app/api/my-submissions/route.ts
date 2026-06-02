import { getSupabaseAdmin } from "@/lib/supabase/admin";

/**
 * Status lookup for a visitor's own submissions. There are no accounts yet, so
 * the client remembers its submission ids in localStorage and asks here for
 * their current status. Returns only low-sensitivity fields (no image/note).
 *
 * Pre-launch note: ids are sequential, so this is enumerable. That's acceptable
 * for "pending/approved" status; add a per-submission token if that changes.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const ids = (url.searchParams.get("ids") ?? "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 100);

  if (ids.length === 0) return Response.json({ submissions: [] });

  const { data } = await getSupabaseAdmin()
    .from("gear_submission")
    .select("id, status, target_gear_id, created_at")
    .in("id", ids);

  return Response.json({ submissions: data ?? [] });
}
