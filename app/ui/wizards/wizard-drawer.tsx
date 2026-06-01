"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { schoolIcon, SLOT_TO_COLLECTION } from "@/lib/gear/types";
import { WIZARD_SCHOOLS, type WizardGender } from "@/lib/wizards/types";
import { useWizards } from "@/lib/wizards/use-wizards";
import { statSlug, sumEquippedBonuses, sumEquippedBySlug } from "@/lib/wizards/stats";

const emptyForm = { name: "", school: "Fire", level: "1", gender: "" };
const SLOT_ORDER = Object.keys(SLOT_TO_COLLECTION);
// Slugs shown in the base-stats section (so they're not repeated in "From gear").
const BASE_SLUGS = new Set(["health", "mana", "energy", "pip_conversion", "pip_chance"]);

type BaseStatsRow = {
  health: number;
  mana: number;
  energy: number;
  pip_conversion: number;
  pip_chance: number;
  training_points: number;
};

// A "base + gear = total" stat line (shows the breakdown only when gear adds to it).
function StatLine({ label, base, gear }: { label: string; base: number; gear: number }) {
  return (
    <li className="flex justify-between gap-2">
      <span>{label}</span>
      <span className="font-semibold">
        {base + gear}
        {gear ? <span className="font-normal text-stone-600"> ({base}+{gear})</span> : null}
      </span>
    </li>
  );
}

type FormValues = { name: string; school: string; level: string; gender: string };

function toWizardData(v: FormValues): {
  name: string;
  school: string;
  level: number;
  gender?: WizardGender;
} {
  return {
    name: v.name.trim(),
    school: v.school,
    level: Number(v.level) || 1,
    gender: v.gender === "male" || v.gender === "female" ? (v.gender as WizardGender) : undefined,
  };
}

// Shared create/edit form (name, school icons, level, ♀/♂ gender). Re-mount with a
// `key` to reset it to fresh `initial` values.
function WizardForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: FormValues;
  submitLabel: string;
  onSubmit: (values: FormValues) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(initial);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!form.name.trim()) return;
        onSubmit(form);
      }}
      className="rounded border border-black bg-[#C4AC89] p-2 text-[#3C0000]"
    >
      <input
        autoFocus
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        placeholder="Wizard name"
        className="w-full rounded border border-black bg-white px-2 py-1 text-sm text-[#3C0000]"
      />

      <p className="mt-2 text-xs font-semibold uppercase tracking-wide">School</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {WIZARD_SCHOOLS.map((s) => (
          <button
            key={s}
            type="button"
            title={s}
            aria-pressed={form.school === s}
            onClick={() => setForm({ ...form, school: s })}
            className={`rounded border p-0.5 ${
              form.school === s ? "border-black bg-white" : "border-transparent opacity-70 hover:opacity-100"
            }`}
          >
            <Image src={schoolIcon(s)} alt={s} width={24} height={24} />
          </button>
        ))}
      </div>

      <label className="mt-2 block text-xs font-semibold uppercase tracking-wide">
        Level
        <input
          type="number"
          min={1}
          max={170}
          value={form.level}
          onChange={(e) => setForm({ ...form, level: e.target.value })}
          className="ml-2 w-16 rounded border border-black bg-white px-2 py-1 text-sm text-[#3C0000]"
        />
      </label>

      <p className="mt-2 text-xs font-semibold uppercase tracking-wide">
        Gender <span className="text-stone-600">(optional)</span>
      </p>
      <div className="mt-1 flex gap-1">
        <button
          type="button"
          title="Female"
          aria-pressed={form.gender === "female"}
          onClick={() => setForm({ ...form, gender: form.gender === "female" ? "" : "female" })}
          className={`rounded border px-3 py-1 text-lg leading-none ${
            form.gender === "female" ? "border-black bg-white" : "border-transparent opacity-70 hover:opacity-100"
          }`}
        >
          ♀
        </button>
        <button
          type="button"
          title="Male"
          aria-pressed={form.gender === "male"}
          onClick={() => setForm({ ...form, gender: form.gender === "male" ? "" : "male" })}
          className={`rounded border px-3 py-1 text-lg leading-none ${
            form.gender === "male" ? "border-black bg-white" : "border-transparent opacity-70 hover:opacity-100"
          }`}
        >
          ♂
        </button>
      </div>

      <div className="mt-3 flex gap-2">
        <button
          type="submit"
          className="flex-1 rounded bg-[#896646] px-2 py-1 text-sm font-semibold text-white hover:brightness-110"
        >
          {submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-black px-2 py-1 text-sm hover:bg-white"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function WizardDrawer() {
  const {
    wizards,
    activeId,
    activeWizard,
    setActiveId,
    create,
    update,
    remove,
    unequip,
    saveBuild,
    loadBuild,
    deleteBuild,
  } = useWizards();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [savingBuild, setSavingBuild] = useState(false);
  const [buildName, setBuildName] = useState("");
  const [baseStats, setBaseStats] = useState<BaseStatsRow | null>(null);

  // Fetch the active wizard's base stats (by school + level) from Supabase.
  const aId = activeWizard?.id;
  const aSchool = activeWizard?.school;
  const aLevel = activeWizard?.level;
  useEffect(() => {
    if (!aId || aSchool == null || aLevel == null) return;
    let cancelled = false;
    fetch(`/api/base-stats?school=${encodeURIComponent(String(aSchool))}&level=${aLevel}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled) setBaseStats(d);
      })
      .catch(() => {
        if (!cancelled) setBaseStats(null);
      });
    return () => {
      cancelled = true;
    };
  }, [aId, aSchool, aLevel]);

  function startCreate() {
    setOpen(true);
    setCreating(true);
  }

  return (
    <aside
      className={`flex shrink-0 flex-col border-r-2 border-black bg-[#896646] text-[#3C0000] transition-[width] duration-200 ${
        open ? "w-64" : "w-16"
      }`}
    >
      {/* Header / toggle */}
      <div className="flex items-center justify-between border-b border-black p-2">
        {open && <span className="px-1 text-sm font-semibold uppercase tracking-wide">Wizards</span>}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? "Collapse wizards" : "Expand wizards"}
          className="rounded px-2 py-1 hover:bg-[#3C0000] hover:text-white"
        >
          {open ? "«" : "»"}
        </button>
      </div>

      {/* Wizard list (scrolls) */}
      <div className="flex-1 overflow-y-auto p-2">
        {open ? (
          <div className="flex flex-col gap-2">
            {wizards.length === 0 && <p className="px-1 py-2 text-sm">No wizards yet.</p>}
            {wizards.map((w) => {
              const active = w.id === activeId;
              const editing = editingId === w.id;
              const confirming = confirmId === w.id;
              const equippedSlots = SLOT_ORDER.filter((s) => w.equipped?.[s]);
              const totals = sumEquippedBonuses(w.equipped);
              const gearBySlug = sumEquippedBySlug(w.equipped);
              const gearOther = totals.filter((t) => !BASE_SLUGS.has(statSlug(t.name)));
              return (
                <div
                  key={w.id}
                  className={`rounded border ${
                    active ? "border-black bg-[#C4AC89]" : "border-transparent bg-[#a78968]"
                  }`}
                >
                  <div className="flex items-center gap-2 p-2">
                    <button
                      type="button"
                      onClick={() => setActiveId(w.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <Image
                        src={schoolIcon(w.school)}
                        alt={w.school}
                        width={active ? 36 : 28}
                        height={active ? 36 : 28}
                        className="shrink-0"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold" title={w.name}>
                          {w.name}
                        </span>
                        <span className="block text-xs text-stone-700">
                          {w.school} · Lvl {w.level}
                          {w.gender ? ` · ${w.gender}` : ""}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(editing ? null : w.id);
                        setConfirmId(null);
                      }}
                      aria-label={`Edit ${w.name}`}
                      className="rounded px-1 text-stone-600 hover:text-[#3C0000]"
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmId(w.id);
                        setEditingId(null);
                      }}
                      aria-label={`Delete ${w.name}`}
                      className="rounded px-1 text-stone-600 hover:text-[#3C0000]"
                    >
                      ×
                    </button>
                  </div>

                  {/* Edit form. */}
                  {editing && (
                    <div className="border-t border-black/40 p-2">
                      <WizardForm
                        key={`edit-${w.id}`}
                        initial={{
                          name: w.name,
                          school: String(w.school),
                          level: String(w.level),
                          gender: w.gender ?? "",
                        }}
                        submitLabel="Save"
                        onSubmit={(v) => {
                          update(w.id, toWizardData(v));
                          setEditingId(null);
                        }}
                        onCancel={() => setEditingId(null)}
                      />
                    </div>
                  )}

                  {/* Confirm before deleting. */}
                  {confirming && !editing && (
                    <div className="border-t border-black/40 p-2 text-xs text-stone-700">
                      <p className="mb-2">
                        Delete <span className="font-semibold">{w.name}</span>?
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            remove(w.id);
                            setConfirmId(null);
                          }}
                          className="rounded bg-[#3C0000] px-2 py-1 font-semibold text-white hover:brightness-125"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          className="rounded border border-black px-2 py-1 hover:bg-white"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Selected wizard: equipped gear + summed gear stats + builds. */}
                  {active && !confirming && !editing && (
                    <div className="border-t border-black/40 px-3 py-2 text-xs text-stone-700">
                      <p className="font-semibold uppercase tracking-wide">Equipped</p>
                      {equippedSlots.length === 0 ? (
                        <p className="mb-2 text-stone-600">
                          Nothing equipped. Hit “Equip” on a gear card.
                        </p>
                      ) : (
                        <ul className="mb-2 space-y-1">
                          {equippedSlots.map((slot) => (
                            <li key={slot} className="flex items-center justify-between gap-2">
                              <span className="min-w-0 truncate">
                                <span className="capitalize text-stone-500">{slot}:</span>{" "}
                                {w.equipped?.[slot]?.Name}
                              </span>
                              <button
                                type="button"
                                onClick={() => unequip(slot)}
                                aria-label={`Unequip ${slot}`}
                                className="shrink-0 text-stone-500 hover:text-[#3C0000]"
                              >
                                ×
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      <p className="font-semibold uppercase tracking-wide">
                        Stats{baseStats ? ` (Lvl ${w.level} ${w.school})` : ""}
                      </p>
                      {baseStats ? (
                        <ul className="mb-2 space-y-0.5">
                          <StatLine label="Health" base={baseStats.health} gear={gearBySlug.health ?? 0} />
                          <StatLine label="Mana" base={baseStats.mana} gear={gearBySlug.mana ?? 0} />
                          <StatLine label="Energy" base={baseStats.energy} gear={gearBySlug.energy ?? 0} />
                          <StatLine
                            label="Pip Conversion"
                            base={baseStats.pip_conversion}
                            gear={gearBySlug.pip_conversion ?? 0}
                          />
                          <StatLine
                            label="Pip Chance"
                            base={baseStats.pip_chance}
                            gear={gearBySlug.pip_chance ?? 0}
                          />
                        </ul>
                      ) : (
                        <p className="mb-2 text-stone-600">
                          No base stats for Lvl {w.level} {w.school}.
                        </p>
                      )}

                      <p className="font-semibold uppercase tracking-wide">From gear</p>
                      {gearOther.length === 0 ? (
                        <p className="text-stone-600">—</p>
                      ) : (
                        <ul className="space-y-0.5">
                          {gearOther.map((t) => (
                            <li key={t.name} className="flex justify-between gap-2">
                              <span className="min-w-0 truncate">{t.name}</span>
                              <span className="shrink-0 font-semibold">
                                +{t.value}
                                {t.percent ? "%" : ""}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}

                      <p className="mt-2 font-semibold uppercase tracking-wide">Builds</p>
                      {(w.builds ?? []).length > 0 && (
                        <ul className="mb-1 space-y-1">
                          {w.builds?.map((b) => (
                            <li key={b.id} className="flex items-center justify-between gap-2">
                              <span className="min-w-0 truncate" title={b.name}>
                                {b.name}
                              </span>
                              <span className="flex shrink-0 items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => loadBuild(b.id)}
                                  className="font-semibold text-[#3C0000] hover:underline"
                                >
                                  Load
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteBuild(b.id)}
                                  aria-label={`Delete build ${b.name}`}
                                  className="text-stone-500 hover:text-[#3C0000]"
                                >
                                  ×
                                </button>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {savingBuild ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!buildName.trim()) return;
                            saveBuild(buildName.trim());
                            setBuildName("");
                            setSavingBuild(false);
                          }}
                          className="flex gap-1"
                        >
                          <input
                            autoFocus
                            value={buildName}
                            onChange={(e) => setBuildName(e.target.value)}
                            placeholder="Build name"
                            className="min-w-0 flex-1 rounded border border-black bg-white px-2 py-1 text-[#3C0000]"
                          />
                          <button
                            type="submit"
                            className="rounded bg-[#896646] px-2 py-1 font-semibold text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSavingBuild(false);
                              setBuildName("");
                            }}
                            className="rounded border border-black px-2 py-1"
                          >
                            ×
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSavingBuild(true)}
                          className="rounded border border-black bg-[#C4AC89] px-2 py-1 text-[#3C0000] hover:bg-[#896646] hover:text-white"
                        >
                          Save current as build
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          // Collapsed: school-icon rail; the active wizard's icon is larger.
          <div className="flex flex-col items-center gap-3">
            {wizards.map((w) => {
              const active = w.id === activeId;
              return (
                <button
                  key={w.id}
                  type="button"
                  title={`${w.name} · ${w.school} Lvl ${w.level}`}
                  onClick={() => {
                    setActiveId(w.id);
                    setOpen(true);
                  }}
                  className={`rounded-full border-2 ${
                    active ? "border-black" : "border-transparent opacity-80 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={schoolIcon(w.school)}
                    alt={w.school}
                    width={active ? 44 : 32}
                    height={active ? 44 : 32}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Create (pinned to bottom) */}
      <div className="border-t border-black p-2">
        {!open ? (
          <button
            type="button"
            onClick={startCreate}
            aria-label="Create wizard"
            title="Create wizard"
            className="mx-auto flex h-9 w-9 items-center justify-center rounded-full border-2 border-black bg-[#C4AC89] text-xl leading-none text-[#3C0000] hover:bg-[#896646] hover:text-white"
          >
            +
          </button>
        ) : creating ? (
          <WizardForm
            key="create"
            initial={emptyForm}
            submitLabel="Create"
            onSubmit={(v) => {
              create(toWizardData(v));
              setCreating(false);
            }}
            onCancel={() => setCreating(false)}
          />
        ) : (
          <button
            type="button"
            onClick={startCreate}
            className="w-full rounded border-2 border-black bg-[#C4AC89] px-2 py-2 text-sm font-semibold text-[#3C0000] hover:bg-[#896646] hover:text-white"
          >
            + Create wizard
          </button>
        )}
      </div>
    </aside>
  );
}
