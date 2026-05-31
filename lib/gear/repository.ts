import type { GearItem } from "./types";

/**
 * The contract every gear data source must satisfy.
 *
 * Pages and components depend ONLY on this interface (via `gearRepository` from
 * `@/lib/gear`), never on Firestore or Supabase directly. To migrate:
 *
 *   1. Add `supabase-repository.ts` that implements `GearRepository`.
 *   2. Point `index.ts` at it.
 *
 * Nothing in `app/` changes.
 */
export interface GearRepository {
  /**
   * All items for a backpack category slug (e.g. "hats"), sorted by name.
   * Returns an empty array for unknown slugs.
   */
  listBySlot(slot: string): Promise<GearItem[]>;

  /**
   * A single item within a category, or null if not found. The slot is
   * required because items currently live in per-category collections; on a
   * single-table Supabase backend this argument can be ignored.
   */
  getById(slot: string, id: string): Promise<GearItem | null>;
}
