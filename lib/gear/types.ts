/**
 * Domain types for Wizard101 gear.
 *
 * These describe the *application's* view of a gear item — deliberately
 * independent of any particular database. The Firestore repository maps raw
 * documents into these shapes; a future Supabase repository will map rows into
 * the same shapes, so nothing outside the repository layer needs to change.
 */

export enum School {
  ANY = "Any",
  BALANCE = "Balance",
  DEATH = "Death",
  FIRE = "Fire",
  ICE = "Ice",
  LIFE = "Life",
  MYTH = "Myth",
  STORM = "Storm",
}

/** Path (under /public) to the symbol icon for a school. */
export function schoolIcon(school: School | string): string {
  const key = String(school).toLowerCase();
  const known = ["any", "balance", "death", "fire", "ice", "life", "myth", "storm"];
  return `/symbols/${known.includes(key) ? key : "any"}.png`;
}

/**
 * Tiered W101 gear bakes its level into the name — "Spooky Carnival Hat
 * (Level 130+)", "Frostbite Boots (Any Level)". The level already lives in its
 * own field, so strip the suffix for display and for matching. Returns the bare
 * base name: "Spooky Carnival Hat".
 */
export function displayName(name: string): string {
  return name.replace(/\s*\((?:any level|level\s*\d+\s*\+?)\)\s*$/i, "").trim();
}

/** Where an item can be obtained. All fields optional — items vary widely. */
export type ObtainedBy = {
  CrownShop?: string;
  DroppedBy?: string[];
  QuestItem?: string;
  Crafted?: string;
  CardPack?: string;
};

export type SellingPrice = {
  HighestSell?: string;
  LowestSell?: string;
};

/**
 * A single gear item.
 *
 * `Bonuses` is an open-ended map (bonus name -> value string like "+75" or
 * "+7%") because the set of possible bonuses is large and grows over time.
 * Note: this open shape is exactly what makes nested querying awkward in
 * Firestore and easy in Postgres/Supabase (JSONB + GIN) — see README.
 */
export type GearItem = {
  /** Firestore document id (or row id once on Supabase). */
  id: string;
  Name: string;
  /** Singular item type as stored in the DB, e.g. "Hat", "Robe". */
  Type: string;
  School: School;
  LevelRequirement: number;
  Bonuses: Record<string, string>;
  "Equipment Set"?: Record<string, string[]>;
  ObtainedBy?: ObtainedBy;
  SellingPrice?: SellingPrice;
  PvpRank?: string;
  IsAuctionable?: boolean;
  IsRetired?: boolean;
  IsSellable?: boolean;
  IsTradeable?: boolean;
  Note?: string;
};

/** Default number of cards shown per page (matches the wireframe grid). */
export const DEFAULT_PAGE_SIZE = 15;

/** A single "stat ≥ min" condition (stat is a slug like "health", "fire_damage"). */
export type StatFilter = {
  stat: string;
  min: number;
};

/** All filters the search supports. Every field is optional. */
export type GearFilters = {
  /** Case-insensitive substring match on name. */
  name?: string;
  school?: School | string;
  levelMin?: number;
  levelMax?: number;
  /** Numeric bonus thresholds; an item must satisfy all of them. */
  stats?: StatFilter[];
};

/** One page of gear results plus the metadata needed to render page controls. */
export type GearPage = {
  items: GearItem[];
  /** 1-based, clamped to a valid page. */
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

/**
 * URL slugs used in `/backpack/[slot]` routes -> the Firestore collection that
 * holds that category's items. In the current data model there is one
 * collection per category (e.g. `Hats`, `Boots`, `Robes`), so the slug simply
 * maps to its PascalCase-plural collection name.
 *
 * This is the single source of truth shared by the header nav and the data
 * layer — add a category here and in `app/ui/header/header.tsx`. Only the
 * categories whose collections exist in Firestore will return data; the rest
 * resolve fine but come back empty until their collection is created.
 */
export const SLOT_TO_COLLECTION: Record<string, string> = {
  hats: "Hats",
  robes: "Robes",
  boots: "Boots",
  wands: "Wands",
  athames: "Athames",
  amulets: "Amulets",
  rings: "Rings",
  decks: "Decks",
  pets: "Pets",
  mounts: "Mounts",
};

/** Resolve a route slug to its collection name, or null if the slug is unknown. */
export function collectionForSlot(slot: string): string | null {
  return SLOT_TO_COLLECTION[slot.toLowerCase()] ?? null;
}
