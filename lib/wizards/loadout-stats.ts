import type { GearItem } from "@/lib/gear/types";
import { sumEquippedBonuses, sumEquippedBySlug, statSlug } from "./stats";

export type StatLine = { label: string; value: string };

/**
 * Primary stats shown first as base(level/school) + gear. The base_stats table
 * is only migrated for a range of levels, so `base` is often null at high
 * levels — in that case these still show the gear contribution so they never
 * silently vanish from the page/preview.
 */
const PRIMARY: { label: string; gearSlug: string; baseCol: string }[] = [
  { label: "Max Health", gearSlug: "health", baseCol: "health" },
  { label: "Mana", gearSlug: "mana", baseCol: "mana" },
  { label: "Energy", gearSlug: "energy", baseCol: "energy" },
  { label: "Pip Conversion", gearSlug: "pip_conversion", baseCol: "pip_conversion" },
  { label: "Power Pip Chance", gearSlug: "power_pip_chance", baseCol: "pip_chance" },
];

// Slugs covered by PRIMARY (so we don't list them again under "From gear").
const PRIMARY_SLUGS = new Set([
  "health",
  "mana",
  "energy",
  "pip_conversion",
  "pip_chance",
  "power_pip_chance",
]);

/** An item card (e.g. "Sprite Card") rather than a flat stat. */
function isCard(name: string): boolean {
  return /\bcard\s*$/i.test(name);
}

/**
 * One stat computation shared by the /share page and its OG preview image so
 * the two never disagree. Returns three groups:
 *  - primary: base + gear totals for the headline stats (shown even if base is null)
 *  - gear:    every other numeric bonus from gear
 *  - cards:   item cards granted by gear (shown separately, not as stats)
 */
export function summarizeLoadout(
  equipped: Record<string, GearItem> | undefined,
  base: Record<string, number> | null,
): { primary: StatLine[]; gear: StatLine[]; cards: StatLine[] } {
  const bySlug = sumEquippedBySlug(equipped);

  const primary: StatLine[] = [];
  for (const p of PRIMARY) {
    const total = (base?.[p.baseCol] ?? 0) + (bySlug[p.gearSlug] ?? 0);
    if (total !== 0) primary.push({ label: p.label, value: `+${total}` });
  }

  const gear: StatLine[] = [];
  const cards: StatLine[] = [];
  for (const t of sumEquippedBonuses(equipped)) {
    if (isCard(t.name)) {
      cards.push({ label: t.name, value: "" });
    } else if (!PRIMARY_SLUGS.has(statSlug(t.name))) {
      gear.push({ label: t.name, value: `+${t.value}${t.percent ? "%" : ""}` });
    }
  }

  return { primary, gear, cards };
}
