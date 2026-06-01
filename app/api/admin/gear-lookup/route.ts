import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

/** Find an existing gear row by type + name, so the reviewer sees new-vs-update. */
export async function GET(request: Request) {
  if (!(await isAdmin())) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const url = new URL(request.url);
  const type = url.searchParams.get("type");
  const name = url.searchParams.get("name");
  if (!type || !name) return Response.json(null);

  const { data } = await getSupabaseAdmin()
    .from("gear")
    .select("id, name, type, school, level, bonuses")
    .eq("type", type)
    .eq("name", name)
    .maybeSingle();

  return Response.json(data);
}
