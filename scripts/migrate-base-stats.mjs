/**
 * Migrate Firebase "BaseStats" -> Supabase base_stats.
 *   node --env-file=.env.local scripts/migrate-base-stats.mjs
 *
 * Run supabase/base_stats.sql first (creates the table). Reads the 7 per-school
 * docs (each a `Level` array indexed by level) and flattens them into rows with
 * snake_case columns. Idempotent (clears base_stats first). Only 7 Firestore reads.
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { createClient } from "@supabase/supabase-js";

function req(name) {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing env var ${name}`);
    process.exit(1);
  }
  return v;
}

function int(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : null;
}

const firebase =
  getApps()[0] ??
  initializeApp({
    credential: cert({
      projectId: req("FIREBASE_PROJECT_ID"),
      clientEmail: req("FIREBASE_CLIENT_EMAIL"),
      privateKey: req("FIREBASE_PRIVATE_KEY").replace(/\\n/g, "\n"),
    }),
  });

const db = getFirestore(firebase);
const supabase = createClient(req("SUPABASE_URL"), req("SUPABASE_SECRET_KEY"), {
  auth: { persistSession: false },
});

const snap = await db.collection("BaseStats").get();
const rows = [];

for (const doc of snap.docs) {
  const school = doc.id.replace(/School$/, ""); // "FireSchool" -> "Fire"
  const levels = doc.data().Level ?? [];
  levels.forEach((e, level) => {
    if (level === 0 || !e) return; // index 0 is a zeroed placeholder
    rows.push({
      school,
      level,
      health: int(e["Health"]),
      mana: int(e["Mana"]),
      energy: int(e["Energy"]),
      pip_conversion: int(e["Pip Conversion"] ?? e["PipConversion"]),
      pip_chance: int(e["Pip Chance"] ?? e["Pip"]),
      training_points: int(e["Total Training Points"] ?? e["TotalTrainingPoints"]),
    });
  });
  console.log(`${doc.id} -> "${school}": ${levels.length - 1} levels`);
}

// Clean reload.
{
  const { error } = await supabase.from("base_stats").delete().gte("level", 0);
  if (error) throw new Error(`base_stats clear failed: ${error.message}`);
}
const BATCH = 500;
for (let i = 0; i < rows.length; i += BATCH) {
  const { error } = await supabase.from("base_stats").insert(rows.slice(i, i + BATCH));
  if (error) throw new Error(`base_stats insert failed: ${error.message}`);
}

console.log(`\nMigrated ${rows.length} base_stat rows across ${snap.size} schools.`);
process.exit(0);
