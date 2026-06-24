/**
 * Parse Wizard101 Central wiki HTML (pasted by an admin) into draft gear data.
 *
 * The wiki encodes stat *types* in icon `alt`/filenames (e.g. `(Icon) Critical`),
 * so we recover full stat names for free — no icon-guessing, no Claude. Pure (no
 * server-only deps) so it runs in the browser. Handles clean HTML (Ctrl+S "HTML
 * only" / copy from the page) and Chrome's escaped "view-source" save.
 */

export type WikiBonus = { stat: string; value: string; unknown?: boolean };
export type ParsedWikiItem = {
  name: string;
  level: number | null;
  school: string;
  type: string;
  bonuses: WikiBonus[];
  droppedBy: string[];
  cardPack: string;
  crafted: string;
  questItem: string;
  sockets: string[];
  isTradeable: boolean | null;
  isAuctionable: boolean | null;
};

const SCHOOL_ICONS = new Set(["Global", "Fire", "Ice", "Storm", "Life", "Death", "Myth", "Balance"]);
const SLOT_MAP: Record<string, string> = {
  Hat: "hats",
  Robe: "robes",
  Boots: "boots",
  Wand: "wands",
  Athame: "athames",
  Amulet: "amulets",
  Ring: "rings",
  Deck: "decks",
};

// WC icon stat name -> our canonical stat name. Unknowns are flagged, not guessed.
const STAT_MAP: Record<string, string> = {
  Damage: "Damage",
  Resistance: "Resistance",
  Resist: "Resistance",
  Accuracy: "Accuracy",
  Critical: "Critical",
  "Critical Block": "Critical Block",
  Block: "Critical Block",
  "Armor Piercing": "Armor Piercing",
  Pierce: "Armor Piercing",
  "Pip Conversion": "Pip Conversion",
  Health: "Health",
  Mana: "Mana",
  Energy: "Energy",
  "Power Pip": "Power Pip Chance",
  "Shadow Pip": "Shadow Pip",
  "Stun Resistance": "Stun Resistance",
  "Outgoing Healing": "Outgoing Life Healing",
  "Incoming Healing": "Incoming Life Healing",
  "Fishing Luck": "Fishing Luck",
};

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))) // &#58; -> ":", &#39; -> "'"
    .replace(/&amp;/g, "&");
}

/**
 * Reconstruct real HTML from a Chrome "view-source" save, then decode entities.
 * A view-source save is *double*-escaped (the page's own `&#58;` becomes
 * `&amp;#58;`), so decode repeatedly until stable — which also covers clean HTML
 * pasted from the page source (single-escaped).
 */
function normalizeHtml(input: string): string {
  let html = input;
  if (/class="line-(?:number|content)"/.test(input)) {
    const cells = [...input.matchAll(/<td class="line-content">([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    html = cells.join("\n").replace(/<span class="html-[a-z-]+">/g, "").replace(/<\/span>/g, "");
  }
  for (let i = 0; i < 3; i++) {
    const decoded = decodeEntities(html);
    if (decoded === html) break;
    html = decoded;
  }
  return html;
}

const stripTags = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const wikiName = (raw: string) => decodeEntities(raw).replace(/_/g, " ").trim();

/**
 * Item names from a pasted category/list page — the name is encoded right in
 * each `/wiki/Item:NAME` URL (robust across clean HTML and view-source). Keeps
 * the "(Level NNN+)" suffix; the coverage diff normalizes it.
 */
export function parseWikiListNames(input: string): string[] {
  const html = normalizeHtml(input);
  const seen = new Map<string, true>();
  for (const m of html.matchAll(/\/wiki\/Item:([^"'#<>\s]+)/g)) {
    let name = m[1];
    try {
      name = decodeURIComponent(name);
    } catch {
      /* not valid percent-encoding — leave as-is */
    }
    name = wikiName(name);
    if (name && !/^file:/i.test(name)) seen.set(name, true);
  }
  return [...seen.keys()];
}

/**
 * Parse one bonus row (`<dd>`). A single row can hold MULTIPLE stats: dual-school
 * lines render as "+3% [Balance] +8% [Storm] [Accuracy]" — two bonuses sharing
 * the trailing stat icon. Values may carry thousands commas ("+1,138").
 */
function parseDd(chunk: string): WikiBonus[] {
  const re = /([+\-]\s?[\d,]+\s?%?)|alt="\(Icon\) ([^."]+)\.png"/g;
  const values: string[] = [];
  const schools: string[] = [];
  const stats: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(chunk))) {
    if (m[1]) values.push(m[1].replace(/[,\s]/g, "")); // "+1,138 " -> "+1138"
    else {
      const name = m[2].trim();
      (SCHOOL_ICONS.has(name) ? schools : stats).push(name);
    }
  }
  if (values.length === 0) return [];

  const distinct = [...new Set(stats)];
  const stat = distinct.length === 1 ? distinct[0] : undefined;
  const mapped = stat ? STAT_MAP[stat] : undefined;
  const out: WikiBonus[] = [];

  // One shared stat, schools pair 1:1 with values (covers single + dual-school).
  if (stat && schools.length === values.length && schools.length > 0) {
    for (let i = 0; i < values.length; i++) {
      out.push({ stat: `${schools[i]} ${mapped ?? stat}`, value: values[i], unknown: mapped ? undefined : true });
    }
    return out;
  }
  // One value, no school icon (global/simple stat).
  if (stat && schools.length === 0 && values.length === 1) {
    const flagPip = stat === "Power Pip" && !values[0].includes("%"); // flat = starting pip
    out.push({ stat: mapped ?? stat, value: values[0], unknown: !mapped || flagPip || undefined });
    return out;
  }
  // Anything odd (mismatched counts, multiple distinct stat icons): flag for review.
  for (let i = 0; i < values.length; i++) {
    const label = [schools[i] ?? schools[0], ...distinct].filter(Boolean).join(" ") || "Unknown";
    out.push({ stat: label, value: values[i], unknown: true });
  }
  return out;
}

export function parseWikiItemHtml(input: string): ParsedWikiItem {
  const html = normalizeHtml(input);

  // Name — full wiki name WITH the "(Level NNN+)" suffix (stored convention).
  const name = decodeEntities(
    html.match(/<title>\s*([\s\S]*?)\s*<\/title>/i)?.[1] ??
      stripTags(html.match(/id="firstHeading"[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? ""),
  )
    .replace(/\s*[-–|]\s*Wizard101.*$/i, "")
    .replace(/^\s*item:/i, "")
    .trim();

  const lvl = stripTags(html).match(/Level Required:\s*(\d+)/i);
  const level = lvl ? Number(lvl[1]) : null;

  // School & slot from the header icons (before the Bonuses section).
  const bonusIdx = html.search(/Bonuses:/i);
  const head = html.slice(0, bonusIdx > 0 ? bonusIdx : 3000);
  const schoolM = head.match(/alt="\(Icon\) (Fire|Ice|Storm|Life|Death|Myth|Balance|Global)\.png"/);
  const school = schoolM ? (schoolM[1] === "Global" ? "Any" : schoolM[1]) : "Any";
  const slotM = head.match(/alt="\(Icon\) (Hat|Robe|Boots|Wand|Athame|Amulet|Ring|Deck)\.png"/);
  const type = slotM ? (SLOT_MAP[slotM[1]] ?? "unknown") : "unknown";

  // Bonuses (stat rows) + item cards (rendered as "+N <Name> Item Card" images).
  const bonuses: WikiBonus[] = [];
  for (const dd of html.matchAll(/<dd>([\s\S]*?)<\/dd>/g)) bonuses.push(...parseDd(dd[1]));
  for (const c of html.matchAll(/alt="\+(\d+) ([^"]+?) Item Card"/g)) {
    bonuses.push({ stat: `${c[2].trim()} Card`, value: `+${c[1]}` });
  }

  // Dropped By — every Creature link in the section (bounded so we don't bleed
  // into the next column), de-duplicated.
  const droppedBy: string[] = [];
  const di = html.search(/Dropped By:/i);
  if (di >= 0) {
    const after = html.slice(di, di + 8000);
    const endRel = after.slice(12).search(/Looks Like|Vendor Sell|Card Pack|Recipe:|<\/table>/i);
    const block = endRel >= 0 ? after.slice(0, endRel + 12) : after;
    for (const m of block.matchAll(/title="Creature:([^"]+)"/g)) {
      const n = wikiName(m[1]);
      if (n && !droppedBy.includes(n)) droppedBy.push(n);
    }
  }

  // Card Pack, Crafted (Recipe), Sockets.
  const cp = html.match(/Card Pack:[\s\S]{0,1500}?title="Item:([^"]+)"/i);
  const cardPack = cp ? wikiName(cp[1]) : "";
  const rec = html.match(/title="Recipe:([^"]+)"/i);
  const crafted = rec ? wikiName(rec[1]) : "";
  const sockets = [...html.matchAll(/alt="([A-Za-z ]+) Socket"/g)].map((m) => m[1].trim());

  // Quest reward — "Reward From:" links to /wiki/Quest:NAME (title is cleanest).
  let questItem = "";
  const rf = html.match(/Reward From:[\s\S]{0,800}?title="Quest:([^"]+)"/i);
  if (rf) {
    questItem = wikiName(rf[1]);
  } else {
    const rf2 = html.match(/Reward From:[\s\S]{0,800}?\/wiki\/Quest:([^"'#<>\s]+)/i);
    if (rf2) {
      try {
        questItem = wikiName(decodeURIComponent(rf2[1]));
      } catch {
        questItem = wikiName(rf2[1]);
      }
    }
  }

  const text = stripTags(html);
  const isTradeable = /no\s*trade|not\s*tradeable/i.test(text)
    ? false
    : /\btradeable\b/i.test(text)
      ? true
      : null;
  const isAuctionable = /no\s*auction|not\s*auctionable/i.test(text)
    ? false
    : /\bauctionable\b/i.test(text)
      ? true
      : null;

  return { name, level, school, type, bonuses, droppedBy, cardPack, crafted, questItem, sockets, isTradeable, isAuctionable };
}
