import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin, SUBMISSIONS_BUCKET } from "@/lib/supabase/admin";

/** Reject a submission: mark it rejected and delete its screenshot. */
export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const submissionId = body?.submissionId;
  if (!submissionId) return Response.json({ error: "submissionId required" }, { status: 400 });

  const supabase = getSupabaseAdmin();
  const { data: sub } = await supabase
    .from("gear_submission")
    .select("image_path")
    .eq("id", submissionId)
    .maybeSingle();
  await supabase
    .from("gear_submission")
    .update({ status: "rejected", reviewed_at: new Date().toISOString() })
    .eq("id", submissionId);
  if (sub?.image_path) {
    await supabase.storage.from(SUBMISSIONS_BUCKET).remove([sub.image_path]);
  }

  return Response.json({ ok: true });
}
