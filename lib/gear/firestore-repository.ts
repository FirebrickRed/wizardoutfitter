import "server-only";

import { getFirestoreDb } from "@/lib/firebase/admin";
import type { GearRepository } from "./repository";
import { collectionForSlot, type GearItem } from "./types";

/**
 * Firestore-backed implementation of `GearRepository`.
 *
 * DATA MODEL: one Firestore collection per gear category (`Hats`, `Boots`,
 * `Robes`, ...). The slug -> collection mapping lives in `SLOT_TO_COLLECTION`
 * (lib/gear/types.ts). Each document is a single gear item whose fields already
 * match `GearItem`.
 *
 * NOTE: there is intentionally no caching here. Cross-request caching is
 * applied once, database-agnostically, in `index.ts` so it survives a future
 * swap to Supabase. Keeping this file cache-free also means every call here is
 * a real billable read — which is exactly what the caching layer minimizes.
 */

/** Turn a raw Firestore document into a typed `GearItem`. */
function toGearItem(id: string, data: FirebaseFirestore.DocumentData): GearItem {
  // Stored field names already match `GearItem` (see lib/gear/types.ts), so
  // this is a shallow merge plus the synthesized id. Centralized here so any
  // future schema drift is handled in exactly one place.
  return { id, ...data } as GearItem;
}

async function listBySlot(slot: string): Promise<GearItem[]> {
  const collection = collectionForSlot(slot);
  if (!collection) return [];

  const snapshot = await getFirestoreDb().collection(collection).get();

  const items = snapshot.docs.map((doc) => toGearItem(doc.id, doc.data()));
  // Sorted in memory rather than via Firestore `orderBy` so no index is
  // required; category sizes are small enough that this is negligible.
  items.sort((a, b) => a.Name.localeCompare(b.Name));
  return items;
}

async function getById(slot: string, id: string): Promise<GearItem | null> {
  const collection = collectionForSlot(slot);
  if (!collection) return null;

  const doc = await getFirestoreDb().collection(collection).doc(id).get();
  if (!doc.exists) return null;
  return toGearItem(doc.id, doc.data()!);
}

export const firestoreGearRepository: GearRepository = {
  listBySlot,
  getById,
};
