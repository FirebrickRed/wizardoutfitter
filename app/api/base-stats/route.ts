import { getSupabase } from "@/lib/supabase/server";

/**
 * Base stats for a wizard's school + level. Returns the row, or null if that
 * (school, level) isn't in the table (e.g. level beyond the migrated range).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const school = url.searchParams.get("school");
  const level = Number(url.searchParams.get("level"));

  if (!school || !Number.isInteger(level)) {
    return Response.json(null);
  }

  const { data, error } = await getSupabase()
    .from("base_stats")
    .select("*")
    .eq("school", school)
    .eq("level", level)
    .maybeSingle();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}
