"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import GearCard from "./gear-card";
import { useCompareMode } from "@/lib/ui/use-compare-mode";
import type { GearItem, GearPage } from "@/lib/gear/types";

/**
 * Infinite-scroll gear grid. The first page is rendered on the server and
 * passed in as `initial` (good for SEO); subsequent pages are fetched from
 * /api/gear as the user scrolls. `query` carries the current filters/sort.
 *
 * The page keys this component by `query`, so changing a filter re-mounts it
 * fresh with the new server-rendered first page.
 */
export default function GearInfiniteList({
  slot,
  query,
  initial,
}: {
  slot: string;
  query: string;
  initial: GearPage;
}) {
  const [items, setItems] = useState<GearItem[]>(initial.items);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const [compareMode, toggleCompare] = useCompareMode();

  const done = items.length >= initial.total;

  const loadMore = useCallback(async () => {
    if (loading || items.length >= initial.total) return;
    setLoading(true);
    setError(null);
    try {
      const next = page + 1;
      const params = new URLSearchParams(query);
      params.set("slot", slot);
      params.set("page", String(next));
      const res = await fetch(`/api/gear?${params.toString()}`);
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data: GearPage = await res.json();
      setItems((prev) => [...prev, ...data.items]);
      setPage(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load more");
    } finally {
      setLoading(false);
    }
  }, [loading, items.length, initial.total, page, query, slot]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore();
      },
      { rootMargin: "400px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadMore]);

  if (initial.total === 0) {
    return <p className="py-12 text-center text-stone-300">No gear matches these filters.</p>;
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2 text-sm text-stone-300">
        <span>{initial.total} items</span>
        <button
          type="button"
          onClick={toggleCompare}
          title="Show how each item's bonuses compare to what your active wizard has equipped"
          className={`rounded border border-[#b4821b] px-2 py-1 text-xs ${
            compareMode ? "bg-[#b4821b] text-black" : "bg-[#3c0000] text-white hover:bg-[#7a2323]"
          }`}
        >
          {compareMode ? "Comparing to equipped ✓" : "Compare to equipped"}
        </button>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((item) => (
          <GearCard key={item.id} item={item} />
        ))}
      </div>

      <div ref={sentinel} className="h-10" />

      {loading && <p className="py-4 text-center text-stone-300">Loading…</p>}
      {error && (
        <p className="py-4 text-center text-red-300">
          {error}{" "}
          <button type="button" onClick={loadMore} className="underline">
            retry
          </button>
        </p>
      )}
      {done && !loading && (
        <p className="py-4 text-center text-stone-400">— end of results —</p>
      )}
    </div>
  );
}
