import { getSupabaseAdmin } from "@/lib/supabase/admin";

/**
 * Publish a loadout — lands as *pending* until an admin approves it (the public
 * browse only shows approved). Posted from the wizard drawer with the wizard's
 * equipped gear snapshotted into `items`.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "Bad request" }, { status: 400 });

  // Honeypot (if the client includes one).
  if (String(body.website ?? "").trim()) return Response.json({ ok: true });

  const { title, author, school, level, kind, items, note } = body;
  if (!title?.trim() || !items || Object.keys(items).length === 0) {
    return Response.json(
      { error: "A title and at least one equipped item are required." },
      { status: 400 },
    );
  }

  const { error } = await getSupabaseAdmin().from("loadout").insert({
    title: String(title).trim().slice(0, 120),
    author: author ? String(author).trim().slice(0, 60) : null,
    school: school || "Any",
    level: Number(level) || 0,
    kind: kind === "style" ? "style" : "stats",
    items,
    note: note ? String(note).trim().slice(0, 500) : null,
    // status defaults to 'pending'
  });
  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ ok: true });
}
