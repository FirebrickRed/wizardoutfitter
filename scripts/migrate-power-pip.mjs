/**
 * One-time: unify the "power pip chance" stat under a single name/slug.
 *   node --env-file=.env.local scripts/migrate-power-pip.mjs
 *
 * "Power Pip" and "Pip Chance" were two names for the same W101 stat (your
 * chance to gain a power pip each turn). This renames both to "Power Pip
 * Chance" (slug power_pip_chance) in:
 *   - gear_stat.stat  (drives filtering / search_gear)
 *   - gear.bonuses    (the JSON shown on cards)
 * Idempotent: safe to re-run.
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("Need SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}
const supabase = createClient(url, key, { auth: { persistSession: false } });

const OLD_KEYS = ["Power Pip", "Pip Chance"];
const NEW_KEY = "Power Pip Chance";
const OLD_SLUGS = ["power_pip", "pip_chance"];
const NEW_SLUG = "power_pip_chance";

// 1) gear_stat slugs ----------------------------------------------------------
const { count: statCount } = await supabase
  .from("gear_stat")
  .select("*", { count: "exact", head: true })
  .in("stat", OLD_SLUGS);
console.log(`gear_stat rows with old slugs: ${statCount ?? 0}`);
if (statCount) {
  const { error } = await supabase
    .from("gear_stat")
    .update({ stat: NEW_SLUG })
    .in("stat", OLD_SLUGS);
  if (error) {
    console.error("gear_stat update failed:", error.message);
    process.exit(1);
  }
  console.log(`  → renamed to ${NEW_SLUG}`);
}

// 2) gear.bonuses JSON keys (paginated) ---------------------------------------
let from = 0;
const page = 1000;
let scanned = 0;
let changed = 0;
let collisions = 0;
for (;;) {
  const { data, error } = await supabase
    .from("gear")
    .select("id, bonuses")
    .order("id", { ascending: true })
    .range(from, from + page - 1);
  if (error) {
    console.error("gear fetch failed:", error.message);
    process.exit(1);
  }
  if (!data || data.length === 0) break;

  for (const row of data) {
    const b = row.bonuses;
    if (!b || typeof b !== "object" || Array.isArray(b)) continue;
    if (!OLD_KEYS.some((k) => k in b)) continue;
    if (OLD_KEYS.every((k) => k in b)) collisions++;

    const next = {};
    for (const [k, v] of Object.entries(b)) {
      next[OLD_KEYS.includes(k) ? NEW_KEY : k] = v; // both old keys → merge
    }
    const { error: ue } = await supabase.from("gear").update({ bonuses: next }).eq("id", row.id);
    if (ue) {
      console.error(`  row ${row.id} update failed:`, ue.message);
      continue;
    }
    changed++;
  }
  scanned += data.length;
  from += page;
}
console.log(`gear scanned: ${scanned}, bonuses updated: ${changed}`);
if (collisions) console.log(`  note: ${collisions} row(s) had BOTH keys (merged into one)`);
console.log("Done.");
process.exit(0);
