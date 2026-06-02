import type { GearFilters } from "./types";

/**
 * Shared, dependency-free filter helpers.
 *
 * Used by the server page, the /api/gear route handler, AND the client filter
 * bar — so it must stay free of any "server-only" imports. Filters live entirely
 * in the URL query string, which makes filtered views shareable and crawlable.
 */

/** Page size for the infinite-scroll grid. */
export const GEAR_PAGE_SIZE = 24;

/** Schools selectable as a focus for school-specific stats. */
export const SCHOOLS = ["Fire", "Ice", "Storm", "Life", "Death", "Myth", "Balance"] as const;

export const SORT_OPTIONS = [
  { value: "name", label: "Name (A–Z)" },
  { value: "name_desc", label: "Name (Z–A)" },
  { value: "level", label: "Level (low → high)" },
  { value: "level_desc", label: "Level (high → low)" },
] as const;
// Note: sorting by a specific stat ("stat:<slug>", highest first) is set from the
// Stats panel by clicking a stat, not from this list.

/** Turn a stat slug into a readable label: "outgoing_healing" -> "Outgoing Healing". */
export function prettyStat(slug: string): string {
  return slug
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/**
 * Stats whose slug depends on a chosen school focus: focus "fire" -> "fire_damage",
 * focus "global" -> "global_damage". Slugs match the real migrated data.
 */
export const FOCUS_STATS = [
  { key: "damage", label: "Damage", suffix: "%" },
  { key: "resistance", label: "Resistance", suffix: "%" },
  { key: "accuracy", label: "Accuracy", suffix: "%" },
  { key: "critical", label: "Critical", suffix: "" },
  { key: "critical_block", label: "Critical Block", suffix: "" },
  { key: "armor_piercing", label: "Armor Piercing", suffix: "%" },
] as const;

/** Stats that are always global (school-independent). Slugs match the real data. */
export const GLOBAL_STATS = [
  { slug: "health", label: "Max Health", suffix: "" },
  { slug: "power_pip_chance", label: "Power Pip Chance", suffix: "%" },
  { slug: "shadow_pip", label: "Shadow Pip", suffix: "%" },
  { slug: "outgoing_life_healing", label: "Outgoing Healing", suffix: "%" },
  { slug: "incoming_life_healing", label: "Incoming Healing", suffix: "%" },
  { slug: "stun_resistance", label: "Stun Resistance", suffix: "%" },
  { slug: "energy", label: "Energy", suffix: "" },
] as const;

export type ParamRecord = Record<string, string | string[] | undefined>;

function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}
function intOrUndef(v: string | string[] | undefined): number | undefined {
  const n = Number(one(v));
  return Number.isFinite(n) ? n : undefined;
}

export type ParsedGearParams = { filters: GearFilters; sort: string };

/** Parse Next's searchParams (or a query record) into repository filters + sort. */
export function parseGearParams(params: ParamRecord): ParsedGearParams {
  const stats: { stat: string; min: number }[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (!key.startsWith("min_")) continue;
    const min = Number(one(value));
    if (Number.isFinite(min) && min > 0) stats.push({ stat: key.slice(4), min });
  }

  return {
    filters: {
      name: one(params.name) || undefined,
      school: one(params.school) || undefined,
      levelMin: intOrUndef(params.lvlMin),
      levelMax: intOrUndef(params.lvlMax),
      stats: stats.length > 0 ? stats : undefined,
    },
    sort: one(params.sort) || "name",
  };
}

/** Form state the filter bar manages; `stats` maps a stat slug to its min (as text). */
export type FilterFormState = {
  name: string;
  school: string;
  lvlMin: string;
  lvlMax: string;
  sort: string;
  stats: Record<string, string>;
};

/** Build the query string for a given form state (omitting empty/default values). */
export function buildGearQuery(state: FilterFormState): string {
  const p = new URLSearchParams();
  if (state.name.trim()) p.set("name", state.name.trim());
  if (state.school) p.set("school", state.school);
  if (state.lvlMin) p.set("lvlMin", state.lvlMin);
  if (state.lvlMax) p.set("lvlMax", state.lvlMax);
  if (state.sort && state.sort !== "name") p.set("sort", state.sort);
  for (const [slug, val] of Object.entries(state.stats)) {
    if (val && Number(val) > 0) p.set(`min_${slug}`, val);
  }
  return p.toString();
}

/** Reconstruct filter-bar form state from URL params (for initial render). */
export function formStateFromParams(params: ParamRecord): FilterFormState {
  const stats: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (key.startsWith("min_")) stats[key.slice(4)] = String(one(value) ?? "");
  }
  return {
    name: one(params.name) ?? "",
    school: one(params.school) ?? "",
    lvlMin: one(params.lvlMin) ?? "",
    lvlMax: one(params.lvlMax) ?? "",
    sort: one(params.sort) ?? "name",
    stats,
  };
}
