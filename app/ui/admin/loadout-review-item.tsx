"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Loadout = {
  id: number;
  title: string;
  author: string | null;
  school: string;
  level: number;
  kind: string;
  items: Record<string, { name?: string; school?: string }> | null;
  note: string | null;
};

export default function LoadoutReviewItem({ loadout }: { loadout: Loadout }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function act(path: string) {
    setBusy(true);
    setError("");
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: loadout.id }),
    });
    if (res.ok) router.refresh();
    else {
      setError("Action failed.");
      setBusy(false);
    }
  }

  return (
    <article className="rounded-lg border-2 border-[#b4821b] bg-[#C4AC89] p-3 text-[#3C0000]">
      <h2 className="text-base font-semibold">{loadout.title}</h2>
      <p className="text-xs text-stone-700">
        {loadout.kind} · {loadout.school} · Lvl {loadout.level}
        {loadout.author ? ` · by ${loadout.author}` : ""}
      </p>

      <ul className="my-2 space-y-0.5 text-sm">
        {Object.entries(loadout.items ?? {}).map(([slot, it]) => (
          <li key={slot} className="flex justify-between gap-2">
            <span className="capitalize text-stone-600">{slot}</span>
            <span className="min-w-0 truncate font-semibold">{it.name ?? "—"}</span>
          </li>
        ))}
      </ul>
      {loadout.note && <p className="mb-2 text-xs text-stone-700">{loadout.note}</p>}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => act("/api/admin/loadout-approve")}
          disabled={busy}
          className="rounded bg-[#3C0000] px-3 py-1 text-sm font-semibold text-white hover:brightness-125 disabled:opacity-60"
        >
          Approve
        </button>
        <button
          type="button"
          onClick={() => act("/api/admin/loadout-reject")}
          disabled={busy}
          className="rounded border border-black px-3 py-1 text-sm hover:bg-white disabled:opacity-60"
        >
          Reject
        </button>
      </div>
      {error && <p className="mt-1 text-sm text-red-800">{error}</p>}
    </article>
  );
}
