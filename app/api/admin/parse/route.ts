import { isAdmin } from "@/lib/admin-auth";
import { isParseAvailable, parseGearImage, ESTIMATED_COST_USD } from "@/lib/claude/parse-gear";

/**
 * Claude-vision parse of a submission screenshot. Admin-only AND local-only:
 * it requires ANTHROPIC_API_KEY, which is set only in .env.local and never in
 * production — so the deployed site returns { available: false } and cannot
 * spend money or be triggered by anyone.
 */

// GET: report whether parsing is wired up here (so the UI can hide the button
// in production, where the key is absent).
export async function GET() {
  if (!(await isAdmin())) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return Response.json({ available: isParseAvailable(), estimateUsd: ESTIMATED_COST_USD });
}

const ALLOWED = new Set(["image/png", "image/jpeg", "image/webp"]);

export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!isParseAvailable()) {
    return Response.json(
      { error: "Claude parsing is not available in this environment (no API key)." },
      { status: 503 },
    );
  }

  const body = await request.json().catch(() => null);
  const imageUrl = body?.imageUrl as string | undefined;
  if (!imageUrl) {
    return Response.json({ error: "imageUrl is required" }, { status: 400 });
  }

  // Fetch the (signed) image and base64-encode it for the vision request.
  let base64: string;
  let mediaType: "image/png" | "image/jpeg" | "image/webp";
  try {
    const res = await fetch(imageUrl);
    if (!res.ok) throw new Error(`image fetch failed (${res.status})`);
    const ct = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    mediaType = (ALLOWED.has(ct) ? ct : "image/png") as typeof mediaType;
    base64 = Buffer.from(await res.arrayBuffer()).toString("base64");
  } catch (e) {
    return Response.json(
      { error: `Could not read the screenshot: ${e instanceof Error ? e.message : "unknown"}` },
      { status: 502 },
    );
  }

  try {
    const result = await parseGearImage(base64, mediaType);
    return Response.json(result);
  } catch (e) {
    return Response.json(
      { error: `Claude parse failed: ${e instanceof Error ? e.message : "unknown"}` },
      { status: 502 },
    );
  }
}
