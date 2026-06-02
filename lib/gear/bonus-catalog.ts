/**
 * Canonical bonus names, matching the real migrated data so `statSlug()` lines up
 * with existing `gear_stat` slugs. Used as autocomplete suggestions in the
 * submission review form (and as the vocabulary the screenshot parser should
 * emit) so stats stay consistent — "Health", never "max health" / "MaxHealth".
 * Rare bonuses (item cards, niche stats) can still be typed freeform.
 */
const SIMPLE = [
  "Health",
  "Power Pip",
  "Shadow Pip",
  "Energy",
  "Incoming Life Healing",
  "Outgoing Life Healing",
  "Stun Resistance",
  "Pip Conversion",
  "Pip Chance",
  "Fishing Luck",
];

const SCHOOLS = ["Global", "Fire", "Ice", "Storm", "Life", "Death", "Myth", "Balance"];
const SCHOOL_STATS = ["Damage", "Resistance", "Accuracy", "Critical", "Critical Block", "Armor Piercing"];

export const BONUS_CATALOG: string[] = [
  ...SIMPLE,
  ...SCHOOLS.flatMap((school) => SCHOOL_STATS.map((stat) => `${school} ${stat}`)),
];
