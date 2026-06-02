import { Suspense } from "react";
import { notFound } from "next/navigation";
import { collectionForSlot } from "@/lib/gear";
import { searchGear } from "@/lib/gear/supabase-repository";
import { GEAR_PAGE_SIZE, parseGearParams, type ParsedGearParams } from "@/lib/gear/filter-params";
import FilterBar from "@/app/ui/gear/filter-bar";
import GearInfiniteList from "@/app/ui/gear/gear-infinite-list";
import GearSkeleton from "@/app/ui/gear/gear-skeleton";

type BackpackSlotPageProps = {
  params: Promise<{ slot: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

// Async results, isolated behind <Suspense> so the filter bar stays interactive
// while a new query loads (the skeleton shows here, not over the whole page).
async function GearResults({
  slot,
  filters,
  sort,
  query,
}: {
  slot: string;
  filters: ParsedGearParams["filters"];
  sort: string;
  query: string;
}) {
  // First page on the server (SEO); the client list streams the rest.
  const first = await searchGear(slot, filters, 1, GEAR_PAGE_SIZE, sort);
  return <GearInfiniteList key={query} slot={slot} query={query} initial={first} />;
}

export default async function BackpackSlotPage({
  params,
  searchParams,
}: BackpackSlotPageProps) {
  const { slot } = await params;

  // Unknown category slug -> 404 rather than rendering an empty list.
  if (!collectionForSlot(slot)) notFound();

  const sp = await searchParams;
  const { filters, sort } = parseGearParams(sp);

  // Filter/sort params for the client list to request further pages (no page/slot).
  const listQuery = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (key === "page" || key === "slot") continue;
    const v = Array.isArray(value) ? value[0] : value;
    if (v != null) listQuery.set(key, v);
  }
  const query = listQuery.toString();

  return (
    // The wizard drawer is provided by the backpack layout; this is just the content.
    <div className="px-4 py-6">
      <FilterBar />
      {/* Key by query+slot so changing a filter re-suspends and shows the skeleton. */}
      <Suspense key={`${slot}?${query}`} fallback={<GearSkeleton />}>
        <GearResults slot={slot} filters={filters} sort={sort} query={query} />
      </Suspense>
    </div>
  );
}
