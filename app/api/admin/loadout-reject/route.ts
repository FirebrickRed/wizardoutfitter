import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

/** Reject a pending loadout (kept as rejected; never shown publicly). */
export async function POST(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body?.id) return Response.json({ error: "id required" }, { status: 400 });

  const { error } = await getSupabaseAdmin()
    .from("loadout")
    .update({ status: "rejected", reviewed_at: new Date().toISOString() })
    .eq("id", body.id);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ ok: true });
}
