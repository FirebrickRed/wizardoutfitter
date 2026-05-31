/**
 * Public entry point for the gear data layer.
 *
 * Import the repository and types from here — never from `firestore-repository`
 * or `firebase/admin` directly.
 *
 * Two responsibilities live here:
 *  1. Selecting the active repository (the ONE line to change for Supabase).
 *  2. Wrapping it in a cross-request cache. The cache is database-agnostic, so
 *     it keeps working unchanged after the Supabase swap — and it is what keeps
 *     us inside Firebase's free-tier read quota (see README "Cost / free tier").
 */
import { unstable_cache } from "next/cache";
import { firestoreGearRepository } from "./firestore-repository";
import type { GearRepository } from "./repository";
import { DEFAULT_PAGE_SIZE, type GearPage } from "./types";

// --- Swap point: change this one line to migrate to Supabase. ---
const activeRepository: GearRepository = firestoreGearRepository;

/**
 * Gear is read-only reference data that changes rarely, so we cache results for
 * a day. After updating gear data, call `revalidateTag("gear")` to refresh
 * everything, or `revalidateTag(gearTag(slot))` to refresh one category.
 */
const REVALIDATE_SECONDS = 86_400; // 24h

/** Cache tag for a single category, e.g. gearTag("hats") -> "gear:hats". */
export function gearTag(slot: string): string {
  return `gear:${slot}`;
}

export const gearRepository: GearRepository = {
  listBySlot: (slot) =>
    unstable_cache(
      () => activeRepository.listBySlot(slot),
      ["gear:list", slot],
      { revalidate: REVALIDATE_SECONDS, tags: ["gear", gearTag(slot)] },
    )(),

  getById: (slot, id) =>
    unstable_cache(
      () => activeRepository.getById(slot, id),
      ["gear:item", slot, id],
      { revalidate: REVALIDATE_SECONDS, tags: ["gear", gearTag(slot)] },
    )(),
};

/**
 * One page of a category, derived from the cached full list.
 *
 * Pagination is done in memory on purpose: `listBySlot` is cached for a day, so
 * the whole category is read from the database at most ~once/day and slicing
 * pages is free — much cheaper than a DB read per page view for a crawler that
 * walks every page. It is also database-agnostic, so the Supabase swap doesn't
 * touch it. If a single category ever grows large enough that one full read is
 * itself costly, push limit/offset into the repository instead.
 */
export async function getGearPage(
  slot: string,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
): Promise<GearPage> {
  const all = await gearRepository.listBySlot(slot);
  const total = all.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * pageSize;
  return {
    items: all.slice(start, start + pageSize),
    page: current,
    pageSize,
    total,
    totalPages,
  };
}

export type { GearRepository } from "./repository";
export type { GearItem, GearPage, ObtainedBy, SellingPrice } from "./types";
export {
  School,
  SLOT_TO_COLLECTION,
  collectionForSlot,
  schoolIcon,
  DEFAULT_PAGE_SIZE,
} from "./types";
