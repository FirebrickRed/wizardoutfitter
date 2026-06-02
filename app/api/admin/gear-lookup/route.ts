import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

/** Find an existing gear row by type + name, so the reviewer sees new-vs-update. */
export async function GET(request: Request) {
  if (!(await isAdmin())) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const url = new URL(request.url);
  const type = url.searchParams.get("type");
  const name = (url.searchParams.get("name") ?? "").trim();
  if (!type || !name) return Response.json({ exact: null, suggestions: [] });

  const supabase = getSupabaseAdmin();

  // Exact (case-insensitive) match so "DRAGOON'S…" finds "Dragoon's…" (avoids dupes).
  const { data: exactRows } = await supabase
    .from("gear")
    .select("id, name, level, bonuses")
    .eq("type", type)
    .ilike("name", name)
    .limit(1);
  const exact = exactRows?.[0] ?? null;

  // "Did you mean" — similar names in the same slot (match on the first words).
  const key = name.split(/\s+/).slice(0, 2).join(" ").replace(/[%_]/g, "");
  const { data: sims } = await supabase
    .from("gear")
    .select("id, name, level")
    .eq("type", type)
    .ilike("name", `%${key}%`)
    .limit(6);
  const suggestions = (sims ?? []).filter((s) => !exact || s.id !== exact.id).slice(0, 5);

  return Response.json({ exact, suggestions });
}
