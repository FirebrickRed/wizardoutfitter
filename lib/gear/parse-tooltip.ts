import { BONUS_CATALOG } from "./bonus-catalog";

/**
 * Best-effort parse of OCR'd Wizard101 tooltip text into draft form fields.
 * OCR is imperfect — this just pre-fills what it can (name, level, bonus lines);
 * the admin corrects before approving. Stat names are normalized to the canonical
 * catalog so they stay consistent.
 */
export type ParsedTooltip = {
  name: string | null;
  level: number | null;
  bonuses: { key: string; value: string }[];
};

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const CATALOG_BY_NORM = new Map(BONUS_CATALOG.map((n) => [norm(n), n]));

// A few common phrasings OCR/game text uses that differ from the catalog.
const ALIASES: Record<string, string> = {
  "max health": "Health",
  "maximum health": "Health",
  "health": "Health",
  "power pips": "Power Pip",
  "shadow pips": "Shadow Pip",
  "incoming healing": "Incoming Life Healing",
  "outgoing healing": "Outgoing Life Healing",
};

function matchStat(raw: string): string | null {
  const n = norm(raw).replace(/^(max|maximum)\s+/, "");
  if (CATALOG_BY_NORM.has(n)) return CATALOG_BY_NORM.get(n)!;
  if (ALIASES[n]) return ALIASES[n];
  // Fall back to a contained canonical name, e.g. "to fire damage" -> "Fire Damage".
  for (const [normName, canonical] of CATALOG_BY_NORM) {
    if (n.includes(normName)) return canonical;
  }
  return null;
}

export function parseTooltipText(text: string): ParsedTooltip {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  let level: number | null = null;
  const bonuses: { key: string; value: string }[] = [];

  for (const line of lines) {
    if (level == null) {
      const lvl = line.match(/level\s*(\d+)/i) ?? line.match(/\b(\d{1,3})\s*\+/);
      if (lvl) level = Number(lvl[1]);
    }

    // Bonus line: "+258 Max Health", "+12% Fire Damage", "-5% Global Resistance".
    const m = line.match(/^([+\-]\s?\d+)\s*(%?)\s+(.+)$/);
    if (m) {
      const value = m[1].replace(/\s/g, "") + (m[2] === "%" ? "%" : "");
      const stat = matchStat(m[3]) ?? m[3].replace(/^(max|maximum)\s+/i, "").trim();
      bonuses.push({ key: stat, value });
    }
  }

  // Name: first line that isn't a level or bonus line (usually the title).
  const name =
    lines.find((l) => !/^[+\-]\s?\d/.test(l) && !/level\s*\d/i.test(l)) ?? null;

  return { name, level, bonuses };
}
