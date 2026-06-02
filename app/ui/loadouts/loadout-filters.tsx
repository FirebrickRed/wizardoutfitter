"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { schoolIcon } from "@/lib/gear/types";
import { SCHOOLS } from "@/lib/gear/filter-params";

const inputClass =
  "rounded-md border border-gold/70 bg-ink-deep px-2 py-1 text-sm text-white placeholder:text-amber-100/40";
const labelClass = "flex flex-col gap-1 text-xs uppercase tracking-wide text-amber-100/70";

type State = { q: string; school: string; lvlMin: string; lvlMax: string };

export default function LoadoutFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [state, setState] = useState<State>({
    q: sp.get("q") ?? "",
    school: sp.get("school") ?? "",
    lvlMin: sp.get("lvlMin") ?? "",
    lvlMax: sp.get("lvlMax") ?? "",
  });
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  function commit(next: State, immediate = false) {
    setState(next);
    if (debounce.current) clearTimeout(debounce.current);
    const push = () => {
      const p = new URLSearchParams();
      if (next.q.trim()) p.set("q", next.q.trim());
      if (next.school) p.set("school", next.school);
      if (next.lvlMin) p.set("lvlMin", next.lvlMin);
      if (next.lvlMax) p.set("lvlMax", next.lvlMax);
      router.push(`${pathname}?${p.toString()}`, { scroll: false });
    };
    if (immediate) push();
    else debounce.current = setTimeout(push, 350);
  }

  return (
    <div className="card-header glow-gold mb-4 flex flex-wrap items-end gap-4 rounded-xl border border-gold/60 p-3">
      <label className={labelClass}>
        Search
        <input
          type="search"
          value={state.q}
          placeholder="Title…"
          onChange={(e) => commit({ ...state, q: e.target.value })}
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
          <span className="text-amber-100/50">–</span>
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
            className={`rounded border px-2 py-1 text-xs transition-colors ${
              state.school === ""
                ? "border-gold bg-rust text-white"
                : "border-transparent text-amber-100/70 hover:bg-ink"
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
              className={`rounded border p-0.5 transition-colors ${
                state.school === s
                  ? "border-gold bg-rust ring-1 ring-gold"
                  : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              <Image src={schoolIcon(s)} alt={s} width={24} height={24} className="h-6 w-6" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
