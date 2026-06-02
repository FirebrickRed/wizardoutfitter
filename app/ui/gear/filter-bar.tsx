"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { schoolIcon } from "@/lib/gear/types";
import {
  SCHOOLS,
  SORT_OPTIONS,
  FOCUS_STATS,
  GLOBAL_STATS,
  buildGearQuery,
  formStateFromParams,
  prettyStat,
  type FilterFormState,
} from "@/lib/gear/filter-params";

const inputClass =
  "rounded border border-[#b4821b] bg-[#3c0000] px-2 py-1 text-white placeholder:text-stone-400";
const labelClass = "flex flex-col gap-1 text-xs uppercase tracking-wide text-stone-200";

export default function FilterBar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [state, setState] = useState<FilterFormState>(() =>
    formStateFromParams(Object.fromEntries(searchParams.entries())),
  );
  const [statsOpen, setStatsOpen] = useState(false);
  const [focus, setFocus] = useState("global");
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statsRef = useRef<HTMLDivElement>(null);

  function commit(next: FilterFormState, immediate = false) {
    setState(next);
    if (debounce.current) clearTimeout(debounce.current);
    const push = () => router.push(`${pathname}?${buildGearQuery(next)}`, { scroll: false });
    if (immediate) push();
    else debounce.current = setTimeout(push, 350);
  }

  // Close the Stats popover when clicking anywhere outside it (or its button).
  useEffect(() => {
    if (!statsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (statsRef.current && !statsRef.current.contains(e.target as Node)) {
        setStatsOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [statsOpen]);

  const focusLabel = focus === "global" ? "Global" : focus;
  const focusSlug = (key: string) => `${focus}_${key}`;
  const sortStat = state.sort.startsWith("stat:") ? state.sort.slice(5) : null;

  function rankByStat(slug: string) {
    // Click a stat to rank by highest; click the active one again to clear.
    commit({ ...state, sort: state.sort === `stat:${slug}` ? "name" : `stat:${slug}` }, true);
  }
  function clearAll() {
    commit({ name: "", school: "", lvlMin: "", lvlMax: "", sort: "name", stats: {} }, true);
  }

  // A stat row: click to rank items by that stat (highest first).
  function StatRow({ slug, label, suffix }: { slug: string; label: string; suffix: string }) {
    const isSort = state.sort === `stat:${slug}`;
    return (
      <button
        type="button"
        onClick={() => rankByStat(slug)}
        className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-sm ${
          isSort ? "bg-[#7a2323] font-semibold text-[#f0c060]" : "hover:bg-[#7a2323]/50"
        }`}
      >
        <span>
          {label}
          {suffix && <span className="text-stone-400"> ({suffix})</span>}
        </span>
        {isSort && <span aria-hidden>↓</span>}
      </button>
    );
  }

  return (
    <div className="sticky top-0 z-20 mb-4 flex flex-wrap items-end gap-4 rounded-lg border border-[#b4821b] bg-[#3c0000] p-3">
      <label className={labelClass}>
        Name
        <input
          type="search"
          value={state.name}
          placeholder="Search by name…"
          onChange={(e) => commit({ ...state, name: e.target.value })}
          className={`${inputClass} w-48`}
        />
      </label>

      <label className={labelClass}>
        Level
        <span className="flex items-center gap-1">
          <input
            type="number"
            min={0}
            value={state.lvlMin}
            placeholder="min"
            onChange={(e) => commit({ ...state, lvlMin: e.target.value })}
            className={`${inputClass} w-16`}
          />
          <span className="text-stone-300">–</span>
          <input
            type="number"
            min={0}
            value={state.lvlMax}
            placeholder="max"
            onChange={(e) => commit({ ...state, lvlMax: e.target.value })}
            className={`${inputClass} w-16`}
          />
        </span>
      </label>

      <div className={labelClass}>
        School
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => commit({ ...state, school: "" }, true)}
            className={`rounded border px-2 py-1 text-xs ${
              state.school === ""
                ? "border-[#b4821b] bg-[#7a2323] text-white"
                : "border-transparent text-stone-300 hover:bg-[#3c0000]"
            }`}
          >
            All
          </button>
          {SCHOOLS.map((s) => (
            <button
              key={s}
              type="button"
              title={s}
              aria-pressed={state.school === s}
              onClick={() => commit({ ...state, school: state.school === s ? "" : s }, true)}
              className={`rounded border p-0.5 ${
                state.school === s
                  ? "border-[#b4821b] bg-[#7a2323] ring-1 ring-[#b4821b]"
                  : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              <Image src={schoolIcon(s)} alt={s} width={24} height={24} className="h-6 w-6" />
            </button>
          ))}
        </div>
      </div>

      <div className={`${labelClass} relative`} ref={statsRef}>
        Stats
        <button
          type="button"
          onClick={() => setStatsOpen((o) => !o)}
          className={`${inputClass} flex items-center gap-2 ${sortStat ? "ring-1 ring-[#b4821b]" : ""}`}
        >
          {sortStat ? `Ranked: ${prettyStat(sortStat)}` : "Rank by stat"}
          <span aria-hidden>▾</span>
        </button>

        {statsOpen && (
          <div className="absolute left-0 top-full z-20 mt-2 w-80 rounded-lg border border-[#b4821b] bg-[#3c0000] p-3 shadow-xl">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs normal-case text-stone-300">Click a stat to rank by highest.</p>
              {sortStat && (
                <button
                  type="button"
                  onClick={() => commit({ ...state, sort: "name" }, true)}
                  className="rounded border border-[#b4821b] px-2 py-0.5 text-xs hover:bg-[#7a2323]"
                >
                  Clear
                </button>
              )}
            </div>

            <label className={`${labelClass} mb-3`}>
              School focus
              <select value={focus} onChange={(e) => setFocus(e.target.value)} className={inputClass}>
                <option value="global">Global</option>
                {SCHOOLS.map((s) => (
                  <option key={s} value={s.toLowerCase()}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <p className="mb-1 text-xs uppercase tracking-wide text-stone-300">{focusLabel} stats</p>
            <div className="mb-3 space-y-1">
              {FOCUS_STATS.map((stat) => (
                <StatRow key={stat.key} slug={focusSlug(stat.key)} label={stat.label} suffix={stat.suffix} />
              ))}
            </div>

            <p className="mb-1 text-xs uppercase tracking-wide text-stone-300">Other</p>
            <div className="space-y-1">
              {GLOBAL_STATS.map((stat) => (
                <StatRow key={stat.slug} slug={stat.slug} label={stat.label} suffix={stat.suffix} />
              ))}
            </div>
          </div>
        )}
      </div>

      <label className={`${labelClass} ml-auto`}>
        Sort
        <select
          value={state.sort}
          onChange={(e) => commit({ ...state, sort: e.target.value }, true)}
          className={inputClass}
        >
          {sortStat && <option value={state.sort}>Highest {prettyStat(sortStat)}</option>}
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={clearAll}
        className="rounded border border-[#b4821b] px-2 py-1 text-xs text-stone-200 hover:bg-[#3c0000]"
      >
        Clear
      </button>
    </div>
  );
}
