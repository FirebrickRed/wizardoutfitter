import { createClient } from "@supabase/supabase-js";
const s = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const counts = new Map();
for (let from = 0; ; from += 1000) {
  const { data, error } = await s.from("gear_stat").select("stat").range(from, from + 999);
  if (error) throw error;
  if (!data.length) break;
  for (const r of data) counts.set(r.stat, (counts.get(r.stat) || 0) + 1);
  if (data.length < 1000) break;
}
const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
console.log(`distinct stats: ${sorted.length}\n(count  stat)`);
for (const [k, c] of sorted) console.log(`  ${String(c).padStart(6)}  ${k}`);
process.exit(0);
