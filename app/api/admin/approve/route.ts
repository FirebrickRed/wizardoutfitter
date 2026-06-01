import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin, SUBMISSIONS_BUCKET } from "@/lib/supabase/admin";
import { parseBonusValue, statSlug } from "@/lib/wizards/stats";

/**
 * Approve a submission: upsert the gear row (by type+name, so it inserts a new
 * item or updates an existing one), rebuild its gear_stat rows from the bonuses,
 * mark the submission approved, and delete the screenshot.
 */
export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body?.name || !body?.type) {
    return Response.json({ error: "name and type are required" }, { status: 400 });
  }
  const { submissionId, name, type, school, level, bonuses } = body as {
    submissionId: number;
    name: string;
    type: string;
    school?: string;
    level?: number | string;
    bonuses?: Record<string, string>;
  };

  const supabase = getSupabaseAdmin();

  const { data: gearRow, error: gearErr } = await supabase
    .from("gear")
    .upsert(
      {
        name: name.trim(),
        type,
        school: school || "Any",
        level: Number(level) || 0,
        bonuses: bonuses ?? {},
        source: "submission",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "type,name" },
    )
    .select("id")
    .single();
  if (gearErr) return Response.json({ error: gearErr.message }, { status: 500 });

  const gearId = gearRow.id;

  // Rebuild stat rows from the bonuses map.
  await supabase.from("gear_stat").delete().eq("gear_id", gearId);
  const statRows = [];
  for (const [bonusName, raw] of Object.entries(bonuses ?? {})) {
    const parsed = parseBonusValue(raw);
    if (!parsed) continue;
    statRows.push({
      gear_id: gearId,
      stat: statSlug(bonusName),
      value: parsed.value,
      unit: parsed.percent ? "percent" : "flat",
    });
  }
  if (statRows.length > 0) {
    const { error: statErr } = await supabase.from("gear_stat").insert(statRows);
    if (statErr) return Response.json({ error: statErr.message }, { status: 500 });
  }

  // Mark the submission approved and clean up the screenshot.
  if (submissionId) {
    const { data: sub } = await supabase
      .from("gear_submission")
      .select("image_path")
      .eq("id", submissionId)
      .maybeSingle();
    await supabase
      .from("gear_submission")
      .update({ status: "approved", reviewed_at: new Date().toISOString(), target_gear_id: gearId })
      .eq("id", submissionId);
    if (sub?.image_path) {
      await supabase.storage.from(SUBMISSIONS_BUCKET).remove([sub.image_path]);
    }
  }

  return Response.json({ ok: true, gearId });
}
