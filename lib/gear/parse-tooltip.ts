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

  const rawName = nameLines
    .join(" ")
    .replace(/[^A-Za-z0-9'’ ()+\-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  // OCR yields the title in ALL CAPS; title-case it for consistent stored data
  // (word-initials only, so "DRAGOON'S" -> "Dragoon's"). Admin can still edit.
  const name = rawName
    ? rawName.toLowerCase().replace(/(^|\s)([a-z])/g, (_, sp, c) => sp + c.toUpperCase())
    : null;

  return { name, level, bonuses };
}
