import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin, SUBMISSIONS_BUCKET } from "@/lib/supabase/admin";
import { parseBonusValue, statSlug } from "@/lib/wizards/stats";
import { displayName } from "@/lib/gear/types";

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
  const { submissionId, name, type, school, level, bonuses, obtainedBy, isAuctionable, isTradeable, isSellable, isRetired, source, sockets, incomplete, incompleteNote } =
    body as {
      submissionId: number;
      name: string;
      type: string;
      school?: string;
      level?: number | string;
      bonuses?: Record<string, string>;
      obtainedBy?: Record<string, unknown> | null;
      isAuctionable?: boolean;
      isTradeable?: boolean;
      isSellable?: boolean;
      isRetired?: boolean;
      source?: string;
      sockets?: string[];
      incomplete?: boolean;
      incompleteNote?: string;
    };

  const supabase = getSupabaseAdmin();

  const fields: Record<string, unknown> = {
    type,
    school: school || "Any",
    level: Number(level) || 0,
    bonuses: bonuses ?? {},
    obtained_by: obtainedBy && Object.keys(obtainedBy).length > 0 ? obtainedBy : null,
    is_auctionable: Boolean(isAuctionable),
    is_tradeable: Boolean(isTradeable),
    is_sellable: Boolean(isSellable),
    is_retired: Boolean(isRetired),
    source: source === "import" ? "import" : "submission",
    updated_at: new Date().toISOString(),
  };
  // Only set these when the caller sent them, so other flows (screenshot review)
  // don't wipe an item's sockets/incomplete state on update.
  if (Array.isArray(sockets)) fields.sockets = sockets;
  if (typeof incomplete === "boolean") fields.incomplete = incomplete;
  if (incompleteNote !== undefined) fields.incomplete_note = incompleteNote.trim() || null;

  // Quest reward → resolve the story_quests row(s). Match by slug (so duplicate
  // "instance" quests that share a slug are treated as the same quest); fall back
  // to display name. Sets the gear FK to a representative row; rewards on every
  // matched row are updated after we know the gear id.
  type QuestRow = { id: number; rewards: Record<string, unknown> | null };
  const questName = obtainedBy && typeof obtainedBy.QuestItem === "string" ? obtainedBy.QuestItem.trim() : "";
  let questRows: QuestRow[] = [];
  if (questName) {
    const slug = questName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    const bySlug = await supabase.from("story_quests").select("id, rewards").eq("slug", slug);
    questRows = (bySlug.data as QuestRow[] | null) ?? [];
    if (questRows.length === 0) {
      const byName = await supabase.from("story_quests").select("id, rewards").ilike("display_name", questName);
      questRows = (byName.data as QuestRow[] | null) ?? [];
    }
    fields.story_quest_id = questRows[0]?.id ?? null;
  }

  // Find the row to update so we don't create duplicates. Tiered gear bakes the
  // level into the name, so match on base name (suffix stripped) + level; fall
  // back to a literal case-insensitive name match. On update we keep the
  // existing (canonical) name; only a brand-new item uses the submitted name.
  const trimmed = name.trim();
  const base = displayName(trimmed);
  const baseLc = base.toLowerCase();
  const lvl = Number(level) || 0;
  const key = base.split(/\s+/).slice(0, 2).join(" ").replace(/[%_]/g, "");
  const { data: cands } = await supabase
    .from("gear")
    .select("id, name, level")
    .eq("type", type)
    .ilike("name", `%${key}%`)
    .limit(50);
  const rows = cands ?? [];
  const existing =
    rows.find((r) => displayName(r.name).toLowerCase() === baseLc && (r.level ?? 0) === lvl) ??
    rows.find((r) => r.name.toLowerCase() === trimmed.toLowerCase()) ??
    null;

  // Canonical stored name (kept on update; submitted name on insert).
  const gearName = existing ? existing.name : trimmed;

  let gearId: number;
  if (existing) {
    const { error } = await supabase.from("gear").update(fields).eq("id", existing.id);
    if (error) return Response.json({ error: error.message }, { status: 500 });
    gearId = existing.id;
  } else {
    const { data, error } = await supabase
      .from("gear")
      .insert({ ...fields, name: name.trim() })
      .select("id")
      .single();
    if (error) return Response.json({ error: error.message }, { status: 500 });
    gearId = data.id;
  }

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

  // Add this item into the matched quest(s)' rewards.items (every instance that
  // shares the slug), de-duplicated by gear id.
  for (const qr of questRows) {
    const rewards: Record<string, unknown> =
      qr.rewards && typeof qr.rewards === "object" ? { ...(qr.rewards as Record<string, unknown>) } : {};
    const items = Array.isArray(rewards.items) ? (rewards.items as { id: number; name: string }[]) : [];
    if (!items.some((it) => it?.id === gearId)) items.push({ id: gearId, name: gearName });
    rewards.items = items;
    await supabase.from("story_quests").update({ rewards }).eq("id", qr.id);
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
