import "server-only";

import { getSupabase } from "@/lib/supabase/server";
import {
  DEFAULT_PAGE_SIZE,
  type GearFilters,
  type GearItem,
  type GearPage,
} from "./types";

/**
 * Supabase-backed gear search.
 *
 * Filtering, sorting and pagination all happen in Postgres via the
 * `search_gear` SQL function (see supabase/schema.sql), so each request reads
 * only the page it returns — no full-collection scans, no Firestore-style read
 * quota. The DB returns snake_case columns; we map them back to the `GearItem`
 * shape the existing cards already consume, so no UI changes are needed.
 */

type SearchRow = {
  total: number;
  id: number;
  name: string;
  type: string;
  school: string;
  level: number;
  is_auctionable: boolean;
  is_tradeable: boolean;
  is_sellable: boolean;
  is_retired: boolean;
  pvp_rank: string | null;
  note: string | null;
  bonuses: Record<string, string> | null;
  obtained_by: GearItem["ObtainedBy"] | null;
  equipment_set: Record<string, string[]> | null;
  selling_price: GearItem["SellingPrice"] | null;
};

function toGearItem(row: SearchRow): GearItem {
  return {
    id: String(row.id),
    Name: row.name,
    Type: row.type,
    School: row.school as GearItem["School"],
    LevelRequirement: row.level,
    Bonuses: row.bonuses ?? {},
    "Equipment Set": row.equipment_set ?? undefined,
    ObtainedBy: row.obtained_by ?? undefined,
    SellingPrice: row.selling_price ?? undefined,
    PvpRank: row.pvp_rank ?? undefined,
    IsAuctionable: row.is_auctionable,
    IsTradeable: row.is_tradeable,
    IsSellable: row.is_sellable,
    IsRetired: row.is_retired,
    Note: row.note ?? undefined,
  };
}

/**
 * Search one gear category (route slug, e.g. "hats") with optional filters,
 * returning a single page plus pagination metadata.
 */
export async function searchGear(
  slot: string,
  filters: GearFilters = {},
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  sort = "name",
): Promise<GearPage> {
  // "stat:<slug>" sorts by a specific bonus value; everything else is a plain key.
  const sortStat = sort.startsWith("stat:") ? sort.slice(5) : null;

  const { data, error } = await getSupabase().rpc("search_gear", {
    p_type: slot,
    p_name: filters.name?.trim() || null,
    p_school: filters.school || null,
    p_level_min: filters.levelMin ?? null,
    p_level_max: filters.levelMax ?? null,
    p_stats: filters.stats ?? [],
    p_sort: sortStat ? "stat" : sort,
    p_sort_stat: sortStat,
    p_limit: pageSize,
    p_offset: (Math.max(1, page) - 1) * pageSize,
  });

  if (error) throw new Error(`search_gear failed: ${error.message}`);

  const rows = (data ?? []) as SearchRow[];
  const total = rows.length > 0 ? Number(rows[0].total) : 0;

  return {
    items: rows.map(toGearItem),
    page: Math.max(1, page),
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
