import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { displayName } from "@/lib/gear/types";

/**
 * Find an existing gear row by type + name, so the reviewer sees new-vs-update.
 *
 * Tiered gear bakes the level into the name ("Spooky Carnival Hat (Level 130+)"),
 * but a parsed screenshot yields the bare "Spooky Carnival Hat". So we match on
 * the base name (suffix stripped) + the level, which pins the right tier and
 * avoids creating a near-duplicate row.
 */
export async function GET(request: Request) {
  if (!(await isAdmin())) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const url = new URL(request.url);
  const type = url.searchParams.get("type");
  const name = (url.searchParams.get("name") ?? "").trim();
  const level = Number(url.searchParams.get("level"));
  if (!type || !name) return Response.json({ exact: null, suggestions: [] });

  const supabase = getSupabaseAdmin();

  const base = displayName(name);
  const baseLc = base.toLowerCase();
  // Pull candidates in the same slot whose names share the base's leading words.
  const key = base.split(/\s+/).slice(0, 2).join(" ").replace(/[%_]/g, "");
  const { data: cands } = await supabase
    .from("gear")
    .select("id, name, level, bonuses, school, obtained_by, is_tradeable, is_auctionable, source, sockets, incomplete, incomplete_note")
    .eq("type", type)
    .ilike("name", `%${key}%`)
    .limit(50);

  const rows = cands ?? [];
  // Same item family (ignoring the level suffix).
  const sameBase = rows.filter((r) => displayName(r.name).toLowerCase() === baseLc);

  // Exact = same family + same level; else a literal name match (case-insensitive).
  const exact =
    (Number.isFinite(level) && level > 0
      ? sameBase.find((r) => r.level === level)
      : null) ??
    rows.find((r) => r.name.toLowerCase() === name.toLowerCase()) ??
    null;

  // Suggestions: the other tiers of this family (or near matches if none).
  const pool = sameBase.length ? sameBase : rows;
  const suggestions = pool
    .filter((s) => !exact || s.id !== exact.id)
    .sort((a, b) => (a.level ?? 0) - (b.level ?? 0))
    .slice(0, 5)
    .map(({ id, name, level }) => ({ id, name, level }));

  return Response.json({ exact, suggestions });
}
