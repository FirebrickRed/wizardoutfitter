import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-side Supabase client using the public anon key. Gear data is
 * read-only and exposed via RLS "public read" policies, so the anon key is
 * sufficient and safe. The service-role key is used only by migration/admin
 * scripts, never here.
 */
let client: SupabaseClient | undefined;

export function getSupabase(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) {
      throw new Error(
        "Missing Supabase env vars (SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY). See .env.example.",
      );
    }
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}
