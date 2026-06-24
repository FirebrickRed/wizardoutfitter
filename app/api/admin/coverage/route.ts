import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

/**
 * Coverage diff: given a slot and a list of item names (parsed from a WC
 * category page), report which we already have, which are missing, and which we
 * have but never human-verified ("stale" = source still "scrape" from the
 * original migration). Admin-only.
 */
export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const slot = String(body?.slot ?? "").trim();
  const names: string[] = Array.isArray(body?.names) ? body.names.map(String) : [];
  if (!slot || names.length === 0) {
    return Response.json({ error: "slot and names are required" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();

  // Pull every row for this slot (Supabase caps at 1000/req, so paginate).
  type Row = { id: number; name: string; level: number; source: string | null; incomplete: boolean | null };
  const rows: Row[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase
      .from("gear")
      .select("id, name, level, source, incomplete")
      .eq("type", slot)
      .range(from, from + page - 1);
    if (error) return Response.json({ error: error.message }, { status: 500 });
    if (!data?.length) break;
    rows.push(...(data as Row[]));
    if (data.length < page) break;
  }

  // Match on the FULL name (incl. the "(Level NNN+)" tier) — tiered items are
  // distinct rows, so we must NOT strip the suffix or every tier collapses onto
  // one row. Light-normalize quotes/whitespace only.
  const norm = (s: string) =>
    s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  const index = new Map<string, Row>();
  for (const r of rows) {
    const k = norm(r.name);
    if (!index.has(k)) index.set(k, r);
  }

  const present: { id: number; name: string; level: number; stale: boolean; incomplete: boolean }[] = [];
  const missing: string[] = [];
  for (const name of names) {
    const r = index.get(norm(name));
    if (r) present.push({ id: r.id, name: r.name, level: r.level, stale: r.source === "scrape", incomplete: Boolean(r.incomplete) });
    else missing.push(name);
  }

  return Response.json({ present, missing, dbCount: rows.length });
}
