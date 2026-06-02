"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { schoolIcon } from "@/lib/gear/types";
import { SCHOOLS } from "@/lib/gear/filter-params";

const inputClass = "rounded border border-[#b4821b] bg-white px-2 py-1 text-sm text-[#3C0000]";
const labelClass = "flex flex-col gap-1 text-xs uppercase tracking-wide text-[#3C0000]";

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
    <div className="mb-4 flex flex-wrap items-end gap-4 rounded-lg border border-[#b4821b] bg-[#C4AC89] p-3">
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
          <span className="text-stone-600">–</span>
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
              state.school === "" ? "border-black bg-white" : "border-transparent hover:bg-white/50"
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
                state.school === s ? "border-black bg-white" : "border-transparent opacity-70 hover:opacity-100"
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
