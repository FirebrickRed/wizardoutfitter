"use client";

import { useSyncExternalStore } from "react";

/**
 * Tiny global toggle for "compare browsed gear to what's equipped." Session-only
 * (module-level), so it survives filter changes / list re-mounts but resets on
 * reload. Shared between the toggle button and every gear card.
 */
let enabled = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}
function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useCompareMode() {
  const value = useSyncExternalStore(
    subscribe,
    () => enabled,
    () => false,
  );
  const toggle = () => {
    enabled = !enabled;
    emit();
  };
  return [value, toggle] as const;
}
