/**
 * Lightweight health/diagnostics endpoint. Reports only the PRESENCE of each
 * required env var (booleans — never the values), so it's safe to hit in
 * production while wiring up Netlify. Handy for confirming env vars actually
 * reach the function runtime (vs. just the build).
 */
export async function GET() {
  return Response.json({
    ok: true,
    node: process.version,
    env: {
      SUPABASE_URL: Boolean(process.env.SUPABASE_URL),
      SUPABASE_PUBLISHABLE_KEY: Boolean(process.env.SUPABASE_PUBLISHABLE_KEY),
      SUPABASE_SECRET_KEY: Boolean(process.env.SUPABASE_SECRET_KEY),
      ADMIN_PASSWORD: Boolean(process.env.ADMIN_PASSWORD),
    },
  });
}
