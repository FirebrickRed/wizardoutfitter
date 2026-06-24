/**
 * Best-effort parse of OCR'd Wizard101 tooltip text into draft form fields.
 *
 * IMPORTANT LIMITATION: W101 tooltips encode the *stat type* as ICONS (health
 * symbol, power-pip symbol, school symbol), not text — so plain OCR can read the
 * numbers, name, and level, but NOT which stat each number is. We therefore fill
 * the value of each bonus and leave the stat name blank for the admin to pick by
 * looking at the icon. (A vision model would be needed to read the icons.)
 */
export type ParsedTooltip = {
  name: string | null;
  level: number | null;
  bonuses: { key: string; value: string }[];
};

const isMeta = (line: string) => /level|set\b|school only|more info/i.test(line);
const hasValue = (line: string) => /[+\-]\s?\d/.test(line);

export function parseTooltipText(text: string): ParsedTooltip {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  let level: number | null = null;
  const bonuses: { key: string; value: string }[] = [];
  const nameLines: string[] = [];
  let nameDone = false;

  for (const line of lines) {
    if (level == null) {
      const lvl = line.match(/level\s*(\d+)/i);
      if (lvl) level = Number(lvl[1]);
    }

    // The title is the leading run of plain lines before the first value/meta line.
    if (!nameDone) {
      if (isMeta(line) || hasValue(line)) nameDone = true;
      else {
        nameLines.push(line);
        continue;
      }
    }

    if (isMeta(line)) continue;

    // Capture the leading +/- value; the stat (an icon) is left for the admin.
    const m = line.match(/([+\-]\s?\d+)\s*(%?)/);
    if (m) {
      bonuses.push({ key: "", value: m[1].replace(/\s/g, "") + (m[2] === "%" ? "%" : "") });
    }
  }

  const name = titleCase(cleanName(nameLines.join(" ")));
  return { name, level, bonuses };
}

function cleanName(s: string): string {
  return s.replace(/[^A-Za-z0-9'’ ()+\-]/g, "").replace(/\s+/g, " ").trim();
}

// OCR yields titles in ALL CAPS; title-case word-initials only ("DRAGOON'S" ->
// "Dragoon's") for consistent stored data. Admin can still edit.
function titleCase(s: string): string | null {
  const t = s.trim();
  return t ? t.toLowerCase().replace(/(^|\s)([a-z])/g, (_, sp, c) => sp + c.toUpperCase()) : null;
}

/**
 * Parse OCR'd text from a Wizard101 Central *wiki page* (a different layout than
 * the in-game tooltip — labeled text rather than a stat panel). Reliable for the
 * text fields (name, level, trade flags) and best-effort for drop source. Stat
 * *types* are still icons OCR can't read, so bonus values come back type-less,
 * same as the in-game parser; use Claude when you need the stat types.
 */
export type ParsedWiki = {
  name: string | null;
  level: number | null;
  bonuses: { key: string; value: string }[];
  droppedBy: string[];
  isTradeable: boolean | null;
  isAuctionable: boolean | null;
};

// Labels that mark the start of a new section (so we know where "Dropped By" ends).
const WIKI_SECTION =
  /^(bonuses|item cards|dropped by|vendor|bazaar|stock|buy price|sell price|tradeable|auctionable|crafted|reagents|gold)\b/i;

export function parseWikiText(text: string): ParsedWiki {
  const raw = text.replace(/\r/g, "");
  const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);

  // Name: the text after "Item:" (OCR often glues it: "ITEM:ALICANE'S FLAME STAFF").
  const itemMatch = raw.match(/item:\s*([^\n]+)/i);
  const name = titleCase(cleanName(itemMatch ? itemMatch[1] : (lines[0] ?? "")));

  // Level: "Level Required: 10+"
  const lvl = raw.match(/level\s*required:?\s*(\d+)/i);
  const level = lvl ? Number(lvl[1]) : null;

  // Trade flags: explicit "No Trade"/"No Auction" win over the bare positive word.
  const isTradeable = /no\s*trade|not\s*tradeable|untradeable/i.test(raw)
    ? false
    : /\btradeable\b/i.test(raw)
      ? true
      : null;
  const isAuctionable = /no\s*auction|not\s*auctionable/i.test(raw)
    ? false
    : /\bauctionable\b/i.test(raw)
      ? true
      : null;

  // Dropped By: the line(s) following the label, until the next section/number.
  const droppedBy: string[] = [];
  const dropIdx = lines.findIndex((l) => /dropped by:?/i.test(l));
  if (dropIdx >= 0) {
    const inline = lines[dropIdx].match(/dropped by:\s*(.+)/i);
    if (inline?.[1]?.trim()) droppedBy.push(inline[1].trim());
    for (let i = dropIdx + 1; i < lines.length; i++) {
      const l = lines[i];
      if (WIKI_SECTION.test(l) || /^\d/.test(l)) break;
      if (/^[A-Za-z][A-Za-z'’ .\-]+$/.test(l)) droppedBy.push(l);
      else break;
    }
  }

  // Bonus values (+/- numbers); the stat type is an icon, left blank for the admin.
  const bonuses: { key: string; value: string }[] = [];
  for (const l of lines) {
    if (/level\s*required/i.test(l)) continue;
    const m = l.match(/([+\-]\s?\d+)\s*(%?)/);
    if (m) bonuses.push({ key: "", value: m[1].replace(/\s/g, "") + (m[2] === "%" ? "%" : "") });
  }

  return { name, level, bonuses, droppedBy, isTradeable, isAuctionable };
}
