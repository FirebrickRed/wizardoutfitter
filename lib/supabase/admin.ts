import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Service-role Supabase client for server-side admin operations (gear
 * submissions, approvals, private-bucket access). Bypasses RLS, so it must
 * NEVER be imported from a Client Component — server routes/actions only.
 */
let client: SupabaseClient | undefined;

export function getSupabaseAdmin(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) {
      throw new Error("Missing SUPABASE_URL / SUPABASE_SECRET_KEY (service role).");
    }
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}

/** Private Storage bucket holding submitted item screenshots. */
export const SUBMISSIONS_BUCKET = "gear-submissions";
