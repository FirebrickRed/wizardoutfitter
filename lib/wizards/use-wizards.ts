"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { GearItem } from "@/lib/gear/types";
import type { Wizard } from "./types";

const WIZARDS_KEY = "wizardoutfitter.wizards";
const ACTIVE_KEY = "wizardoutfitter.activeWizardId";

export type WizardState = { wizards: Wizard[]; activeId: string | null };

/**
 * localStorage-backed wizard store, exposed via useSyncExternalStore so it's
 * SSR-safe (server renders the empty snapshot, then hydrates to stored data
 * with no mismatch) and stays in sync across tabs. When accounts arrive, swap
 * the store internals for Supabase — the hook's return shape stays the same.
 */

const EMPTY: WizardState = { wizards: [], activeId: null };
let cache: WizardState | null = null;
const listeners = new Set<() => void>();

function load(): WizardState {
  try {
    const raw = localStorage.getItem(WIZARDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return {
      wizards: Array.isArray(parsed) ? parsed : [],
      activeId: localStorage.getItem(ACTIVE_KEY),
    };
  } catch {
    return EMPTY;
  }
}

function getSnapshot(): WizardState {
  if (cache === null) cache = load();
  return cache;
}

function getServerSnapshot(): WizardState {
  return EMPTY;
}

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  // Reflect changes made in other tabs.
  const onStorage = (e: StorageEvent) => {
    if (e.key === WIZARDS_KEY || e.key === ACTIVE_KEY) {
      cache = load();
      emit();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function persist(next: WizardState) {
  cache = next;
  try {
    localStorage.setItem(WIZARDS_KEY, JSON.stringify(next.wizards));
    if (next.activeId) localStorage.setItem(ACTIVE_KEY, next.activeId);
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    /* ignore */
  }
  emit();
}

export function useWizards() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const create = useCallback((data: Omit<Wizard, "id">) => {
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const snap = getSnapshot();
    persist({ wizards: [...snap.wizards, { ...data, id }], activeId: id });
  }, []);

  const remove = useCallback((id: string) => {
    const snap = getSnapshot();
    persist({
      wizards: snap.wizards.filter((w) => w.id !== id),
      activeId: snap.activeId === id ? null : snap.activeId,
    });
  }, []);

  const setActiveId = useCallback((id: string | null) => {
    persist({ ...getSnapshot(), activeId: id });
  }, []);

  // Equip/unequip target the active wizard. Slot = the item's Type slug.
  const equip = useCallback((item: GearItem) => {
    const snap = getSnapshot();
    if (!snap.activeId) return;
    persist({
      ...snap,
      wizards: snap.wizards.map((w) =>
        w.id === snap.activeId
          ? { ...w, equipped: { ...(w.equipped ?? {}), [item.Type]: item } }
          : w,
      ),
    });
  }, []);

  const unequip = useCallback((slot: string) => {
    const snap = getSnapshot();
    if (!snap.activeId) return;
    persist({
      ...snap,
      wizards: snap.wizards.map((w) => {
        if (w.id !== snap.activeId) return w;
        const next = { ...(w.equipped ?? {}) };
        delete next[slot];
        return { ...w, equipped: next };
      }),
    });
  }, []);

  // Build = a named snapshot of the active wizard's current equipped setup.
  const saveBuild = useCallback((name: string) => {
    const snap = getSnapshot();
    if (!snap.activeId) return;
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    persist({
      ...snap,
      wizards: snap.wizards.map((w) =>
        w.id === snap.activeId
          ? { ...w, builds: [...(w.builds ?? []), { id, name, equipped: { ...(w.equipped ?? {}) } }] }
          : w,
      ),
    });
  }, []);

  const loadBuild = useCallback((buildId: string) => {
    const snap = getSnapshot();
    if (!snap.activeId) return;
    persist({
      ...snap,
      wizards: snap.wizards.map((w) => {
        if (w.id !== snap.activeId) return w;
        const build = w.builds?.find((b) => b.id === buildId);
        return build ? { ...w, equipped: { ...build.equipped } } : w;
      }),
    });
  }, []);

  const deleteBuild = useCallback((buildId: string) => {
    const snap = getSnapshot();
    if (!snap.activeId) return;
    persist({
      ...snap,
      wizards: snap.wizards.map((w) =>
        w.id === snap.activeId
          ? { ...w, builds: (w.builds ?? []).filter((b) => b.id !== buildId) }
          : w,
      ),
    });
  }, []);

  const update = useCallback(
    (id: string, patch: Partial<Pick<Wizard, "name" | "school" | "level" | "gender">>) => {
      const snap = getSnapshot();
      persist({
        ...snap,
        wizards: snap.wizards.map((w) => (w.id === id ? { ...w, ...patch } : w)),
      });
    },
    [],
  );

  const activeWizard = state.wizards.find((w) => w.id === state.activeId) ?? null;

  return {
    wizards: state.wizards,
    activeId: state.activeId,
    activeWizard,
    setActiveId,
    create,
    update,
    remove,
    equip,
    unequip,
    saveBuild,
    loadBuild,
    deleteBuild,
  };
}
