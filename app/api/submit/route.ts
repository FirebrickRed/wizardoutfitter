import { getSupabaseAdmin, SUBMISSIONS_BUCKET } from "@/lib/supabase/admin";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ["image/png", "image/jpeg", "image/webp"];

/**
 * Public gear-submission endpoint: accepts a screenshot + optional note, stores
 * them as a *pending* submission. Nothing reaches `gear` until an admin approves.
 *
 * Anti-abuse (pre-alpha): a honeypot field + file type/size validation. Add
 * Cloudflare Turnstile + per-IP rate limiting before public launch.
 */
export async function POST(request: Request) {
  const form = await request.formData();

  // Honeypot: real users never fill "website"; bots often do. Pretend success.
  if (String(form.get("website") ?? "").trim()) {
    return Response.json({ ok: true });
  }

  const file = form.get("image");
  const note = String(form.get("note") ?? "").slice(0, 1000).trim();
  const type = String(form.get("type") ?? "").trim();

  if (!(file instanceof File)) {
    return Response.json({ error: "Please choose a screenshot to upload." }, { status: 400 });
  }
  if (!ALLOWED.includes(file.type)) {
    return Response.json({ error: "Image must be PNG, JPG, or WebP." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return Response.json({ error: "Image must be under 5 MB." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `submissions/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(SUBMISSIONS_BUCKET)
    .upload(path, file, { contentType: file.type });
  if (uploadError) {
    return Response.json({ error: uploadError.message }, { status: 500 });
  }

  const { data: inserted, error: insertError } = await supabase
    .from("gear_submission")
    .insert({ image_path: path, note: note || null, parsed: type ? { type } : null })
    .select("id")
    .single();
  if (insertError) {
    // Roll back the orphaned upload so a failed insert doesn't leave a file behind.
    await supabase.storage.from(SUBMISSIONS_BUCKET).remove([path]);
    return Response.json({ error: insertError.message }, { status: 500 });
  }

  // Return the id so the client can track this submission's status (localStorage).
  return Response.json({ ok: true, id: inserted.id, type: type || null });
}
