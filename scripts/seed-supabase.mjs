/**
 * Seed Supabase with demo gear so the page is browsable before the real
 * Firestore migration. Loads the 7 real hats (scripts/seed-hats.json) plus a
 * generated set across hats/robes/boots with varied schools, levels and
 * bonuses so pagination and every filter dimension have data.
 *
 *   npm run seed:supabase
 *
 * Idempotent (upserts on type+name). Run schema.sql first. Uses the secret key.
 * This is throwaway demo data — the real migration replaces it.
 */
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

function req(name) {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing env var ${name}`);
    process.exit(1);
  }
  return v;
}

function statSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
function parseStatValue(raw) {
  if (typeof raw !== "string") return null;
  const m = raw.match(/-?\d+(\.\d+)?/);
  if (!m) return null;
  return { value: Number(m[0]), unit: raw.includes("%") ? "percent" : "flat" };
}

const supabase = createClient(req("SUPABASE_URL"), req("SUPABASE_SECRET_KEY"), {
  auth: { persistSession: false },
});

// ── Real hats from the old testing data ──────────────────────────────────────
const realData = JSON.parse(await readFile(new URL("./seed-hats.json", import.meta.url)));
const realHats = (realData.Hats ?? []).map((d) => ({
  name: d.Name,
  type: "hats",
  school: d.School ?? "Any",
  level: Number(d.LevelRequirement ?? 0) || 0,
  is_auctionable: Boolean(d.IsAuctionable),
  is_tradeable: Boolean(d.IsTradeable),
  is_sellable: Boolean(d.IsSellable),
  is_retired: Boolean(d.IsRetired),
  pvp_rank: d.PvpRank && d.PvpRank !== "None" ? d.PvpRank : null,
  note: d.Note ?? null,
  bonuses: d.Bonuses ?? {},
  obtained_by: d.ObtainedBy ?? null,
  equipment_set: d["Equipment Set"] ?? null,
  selling_price: d.SellingPrice ?? null,
  source: "scrape",
}));

// ── Generated demo gear ──────────────────────────────────────────────────────
const SCHOOLS = ["Fire", "Ice", "Storm", "Life", "Death", "Myth", "Balance", "Any"];
const TYPES = ["hats", "robes", "boots"];
const ADJ = ["Ancient", "Blazing", "Frost", "Storm", "Shadow", "Radiant", "Wicked", "Royal", "Savage", "Mystic"];
const NOUN = { hats: ["Cowl", "Crown", "Helm", "Hood", "Cap"], robes: ["Robe", "Vestment", "Tunic", "Mantle", "Garb"], boots: ["Boots", "Greaves", "Sandals", "Treads", "Stompers"] };

// Deterministic-ish PRNG so re-seeding is stable.
let seed = 1337;
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const int = (min, max) => min + Math.floor(rand() * (max - min + 1));

function makeBonuses(school) {
  const b = { Health: `+${int(20, 600)} Max`, "Power Pip": `+${int(2, 18)}%` };
  if (rand() < 0.7) b[`${school === "Any" ? "Global" : school} Damage`] = `+${int(3, 35)}%`;
  if (rand() < 0.6) b["Global Resistance"] = `+${int(2, 18)}%`;
  if (rand() < 0.4) b[`${school === "Any" ? "Global" : school} Resistance`] = `+${int(2, 20)}%`;
  if (rand() < 0.4) b["Outgoing Healing"] = `+${int(3, 30)}%`;
  if (rand() < 0.25) b["Incoming Healing"] = `+${int(3, 25)}%`;
  if (rand() < 0.5) b[`${school === "Any" ? "Global" : school} Critical`] = `+${int(10, 250)}`;
  if (rand() < 0.35) b[`${school === "Any" ? "Global" : school} Armor Piercing`] = `+${int(2, 15)}%`;
  return b;
}

// A few real story_quests to demo gear -> quest -> world links.
const { data: questSample } = await supabase
  .from("story_quests")
  .select("id")
  .limit(200);
const questIds = (questSample ?? []).map((q) => q.id);

const generated = [];
for (const type of TYPES) {
  for (let i = 0; i < 30; i++) {
    const school = pick(SCHOOLS);
    const name = `${pick(ADJ)} ${school} ${pick(NOUN[type])} #${i + 1}`;
    generated.push({
      name,
      type,
      school,
      level: int(1, 150),
      is_auctionable: rand() < 0.6,
      is_tradeable: rand() < 0.7,
      is_sellable: true,
      is_retired: rand() < 0.1,
      pvp_rank: rand() < 0.2 ? "Knight" : null,
      note: null,
      bonuses: makeBonuses(school),
      obtained_by: { DroppedBy: ["Demo Boss"] },
      equipment_set: null,
      selling_price: { LowestSell: `${int(50, 5000)} Gold` },
      story_quest_id: questIds.length && rand() < 0.3 ? pick(questIds) : null,
      source: "submission",
    });
  }
}

const gearRows = [...realHats, ...generated];

// ── Upsert gear, then replace stat rows ──────────────────────────────────────
const idByKey = new Map();
const BATCH = 500;
for (let i = 0; i < gearRows.length; i += BATCH) {
  const { data, error } = await supabase
    .from("gear")
    .upsert(gearRows.slice(i, i + BATCH), { onConflict: "type,name" })
    .select("id,type,name");
  if (error) throw new Error(`gear upsert failed: ${error.message}`);
  for (const r of data) idByKey.set(`${r.type} ${r.name}`, r.id);
}

const statRows = [];
for (const row of gearRows) {
  const id = idByKey.get(`${row.type} ${row.name}`);
  if (!id) continue;
  for (const [bonusName, bonusValue] of Object.entries(row.bonuses ?? {})) {
    const parsed = parseStatValue(bonusValue);
    if (!parsed) continue;
    statRows.push({ gear_id: id, stat: statSlug(bonusName), value: parsed.value, unit: parsed.unit });
  }
}

const ids = [...idByKey.values()];
for (let i = 0; i < ids.length; i += BATCH) {
  await supabase.from("gear_stat").delete().in("gear_id", ids.slice(i, i + BATCH));
}
for (let i = 0; i < statRows.length; i += BATCH) {
  const { error } = await supabase.from("gear_stat").insert(statRows.slice(i, i + BATCH));
  if (error) throw new Error(`gear_stat insert failed: ${error.message}`);
}

console.log(`Seeded ${gearRows.length} gear rows and ${statRows.length} stat rows.`);
process.exit(0);
