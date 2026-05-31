import type { GearItem } from "@/lib/gear/types";

export type StatTotal = { name: string; value: number; percent: boolean };

/** Parse a bonus value string ("+258 Max", "+12%") into a number + percent flag. */
export function parseBonusValue(
  raw: unknown,
): { value: number; percent: boolean } | null {
  if (raw == null) return null;
  const s = String(raw);
  const match = s.match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  return { value: Number(match[0]), percent: s.includes("%") };
}

/**
 * Sum the numeric bonuses across a wizard's equipped items — the *gear*
 * contribution to stats. (Base stats from level/school will be added on top
 * once the `base_stats` table is migrated.)
 */
export function sumEquippedBonuses(
  equipped: Record<string, GearItem> | undefined,
): StatTotal[] {
  const totals = new Map<string, StatTotal>();
  for (const item of Object.values(equipped ?? {})) {
    for (const [name, raw] of Object.entries(item.Bonuses ?? {})) {
      const parsed = parseBonusValue(raw);
      if (!parsed) continue;
      const existing = totals.get(name);
      if (existing) {
        existing.value += parsed.value;
        existing.percent = existing.percent || parsed.percent;
      } else {
        totals.set(name, { name, value: parsed.value, percent: parsed.percent });
      }
    }
  }
  return [...totals.values()].sort((a, b) => a.name.localeCompare(b.name));
}
