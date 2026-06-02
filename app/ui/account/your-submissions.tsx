"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";

// No accounts yet — the submit page records each submission's id in localStorage,
// and this reads them back and asks the server for their current status.

type Local = { id: number; type?: string | null; at?: number };
type Remote = { id: number; status: string; target_gear_id: number | null };

const STORE_KEY = "wo_submissions";

const BADGE: Record<string, string> = {
  pending: "border-gold/60 bg-gold/15 text-bark-dark",
  approved: "border-green-700/40 bg-green-700/15 text-green-900",
  rejected: "border-red-800/40 bg-red-800/15 text-red-900",
};

// SSR-safe localStorage read (no setState-in-effect): server sees "[]", the
// client swaps in the real value after hydration.
function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
}
function useLocalSubmissions(): Local[] {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(STORE_KEY) ?? "[]",
    () => "[]",
  );
  return useMemo(() => {
    try {
      return JSON.parse(raw) as Local[];
    } catch {
      return [];
    }
  }, [raw]);
}

function StatusBadge({ status }: { status?: string }) {
  const s = status ?? "pending";
  const label = s.charAt(0).toUpperCase() + s.slice(1);
  return (
    <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${BADGE[s] ?? BADGE.pending}`}>
      {label}
    </span>
  );
}

export default function YourSubmissions() {
  const local = useLocalSubmissions();
  const [remote, setRemote] = useState<Record<number, Remote>>({});

  useEffect(() => {
    if (local.length === 0) return;
    let cancelled = false;
    const ids = local.map((l) => l.id).join(",");
    fetch(`/api/my-submissions?ids=${ids}`)
      .then((r) => (r.ok ? r.json() : { submissions: [] }))
      .then((d: { submissions: Remote[] }) => {
        if (cancelled) return;
        const map: Record<number, Remote> = {};
        for (const s of d.submissions ?? []) map[s.id] = s;
        setRemote(map);
      })
      .catch(() => {
        /* offline — show what we have, status defaults to pending */
      });
    return () => {
      cancelled = true;
    };
  }, [local]);

  // Nothing submitted from this browser — don't show the section.
  if (local.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="font-display mb-3 text-2xl text-ink">Your submissions</h2>
      <ul className="flex max-w-2xl flex-col gap-2">
        {local.map((l) => {
          const r = remote[l.id];
          return (
            <li
              key={l.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-gold/50 bg-parchment px-4 py-2"
            >
              <span className="min-w-0">
                <span className="font-semibold text-ink">
                  {l.type ? l.type[0].toUpperCase() + l.type.slice(1) : "Submission"} #{l.id}
                </span>
                {l.at ? (
                  <span className="ml-2 text-xs text-bark-dark">
                    {new Date(l.at).toLocaleDateString()}
                  </span>
                ) : null}
              </span>
              <span className="flex shrink-0 items-center gap-3">
                {r?.status === "approved" && r.target_gear_id ? (
                  <Link href="/backpack" className="text-xs text-ink underline">
                    added ✓
                  </Link>
                ) : null}
                <StatusBadge status={r?.status} />
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-bark-dark">
        Tracked on this device only (no account needed yet).
      </p>
    </section>
  );
}
