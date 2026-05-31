/**
 * Supabase connectivity + schema check.
 *   npm run check:supabase
 *
 * Confirms the URL/keys work, that schema.sql has been applied (gear, gear_stat),
 * and prints the columns of your existing quests/worlds tables so we can wire the
 * gear→quest link without you pasting the schema. Uses the service-role key when
 * present (bypasses RLS for an accurate look); falls back to the publishable key.
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
if (!url) {
  console.error("Missing SUPABASE_URL in .env.local");
  process.exit(1);
}

const serviceKey = process.env.SUPABASE_SECRET_KEY;
const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const key = serviceKey || anonKey;
if (!key) {
  console.error("Missing a Supabase key (SUPABASE_SECRET_KEY or SUPABASE_PUBLISHABLE_KEY)");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
console.log(`Connecting to ${url}`);
console.log(`Using ${serviceKey ? "secret" : "publishable"} key\n`);

// gear tables we expect after schema.sql; quests/worlds are yours (introspected).
const tables = ["gear", "gear_stat", "story_quests", "worlds"];

for (const table of tables) {
  const { count, error } = await supabase
    .from(table)
    .select("*", { count: "exact", head: true });

  if (error) {
    console.log(`✗ ${table}: ${error.message}`);
    continue;
  }
  console.log(`✓ ${table}: ${count ?? "?"} rows`);

  const { data } = await supabase.from(table).select("*").limit(1);
  if (data && data[0]) {
    console.log(`    columns: ${Object.keys(data[0]).join(", ")}`);
  }
}

process.exit(0);
