"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { SLOT_TO_COLLECTION, schoolIcon } from "@/lib/gear/types";
import { SCHOOLS } from "@/lib/gear/filter-params";
import { BONUS_CATALOG } from "@/lib/gear/bonus-catalog";
import { parseTooltipText } from "@/lib/gear/parse-tooltip";

const SLOTS = Object.keys(SLOT_TO_COLLECTION);
const fieldClass = "rounded border border-[#b4821b] bg-white px-2 py-1 text-sm text-[#3C0000]";

type ExistingGear = { id: number; name: string; level: number; bonuses: Record<string, string> | null } | null;

export default function ReviewItem({
  submission,
}: {
  submission: {
    id: number;
    note: string | null;
    imageUrl: string | null;
    parsed?: Record<string, unknown> | null;
  };
}) {
  // The submitter may have told us the slot (the screenshot doesn't show it).
  const hintedType =
    typeof submission.parsed?.type === "string" ? (submission.parsed.type as string) : "";
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState(SLOTS.includes(hintedType) ? hintedType : SLOTS[0]);
  const [school, setSchool] = useState("Any");
  const [level, setLevel] = useState("1");
  const [bonusRows, setBonusRows] = useState<{ key: string; value: string }[]>([{ key: "", value: "" }]);
  const [existing, setExisting] = useState<ExistingGear>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [parsing, setParsing] = useState(false);
  const [suggestions, setSuggestions] = useState<{ id: number; name: string; level: number }[]>([]);
  const [droppedBy, setDroppedBy] = useState("");
  const [crownShop, setCrownShop] = useState("");
  const [quest, setQuest] = useState("");
  const [crafted, setCrafted] = useState("");
  const [isAuctionable, setIsAuctionable] = useState(true);
  const [isTradeable, setIsTradeable] = useState(true);
  const [isSellable, setIsSellable] = useState(true);
  const [isRetired, setIsRetired] = useState(false);

  // Free, client-side OCR: read the screenshot and pre-fill the form. Imperfect —
  // the admin corrects before approving. Tesseract is lazy-loaded on click.
  async function parseScreenshot() {
    if (!submission.imageUrl) return;
    setParsing(true);
    setError("");
    try {
      const { default: Tesseract } = await import("tesseract.js");
      const blob = await (await fetch(submission.imageUrl)).blob();
      const { data } = await Tesseract.recognize(blob, "eng");
      const parsed = parseTooltipText(data.text);
      if (parsed.name) setName(parsed.name);
      if (parsed.level != null) setLevel(String(parsed.level));
      if (parsed.bonuses.length > 0) setBonusRows(parsed.bonuses);
      setChecked(false);
    } catch (e) {
      setError(`OCR failed: ${e instanceof Error ? e.message : "unknown error"}`);
    } finally {
      setParsing(false);
    }
  }

  function setRow(i: number, patch: Partial<{ key: string; value: string }>) {
    setBonusRows((rows) => rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }
  const buildBonuses = () => {
    const out: Record<string, string> = {};
    for (const r of bonusRows) if (r.key.trim()) out[r.key.trim()] = r.value;
    return out;
  };

  async function checkExisting() {
    if (!name.trim()) return;
    const res = await fetch(
      `/api/admin/gear-lookup?type=${encodeURIComponent(type)}&name=${encodeURIComponent(name.trim())}`,
    );
    if (res.ok) {
      const data = await res.json();
      setExisting(data.exact ?? null);
      setSuggestions(data.suggestions ?? []);
    } else {
      setExisting(null);
      setSuggestions([]);
    }
    setChecked(true);
  }

  function buildObtainedBy() {
    const out: Record<string, unknown> = {};
    const drops = droppedBy.split(",").map((s) => s.trim()).filter(Boolean);
    if (drops.length) out.DroppedBy = drops;
    if (crownShop.trim()) out.CrownShop = crownShop.trim();
    if (quest.trim()) out.QuestItem = quest.trim();
    if (crafted.trim()) out.Crafted = crafted.trim();
    return out;
  }

  async function approve() {
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    setBusy(true);
    setError("");
    const res = await fetch("/api/admin/approve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        submissionId: submission.id,
        name,
        type,
        school,
        level: Number(level) || 0,
        bonuses: buildBonuses(),
        obtainedBy: buildObtainedBy(),
        isAuctionable,
        isTradeable,
        isSellable,
        isRetired,
      }),
    });
    if (res.ok) router.refresh();
    else {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Approve failed.");
      setBusy(false);
    }
  }

  async function reject() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/admin/reject", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ submissionId: submission.id }),
    });
    if (res.ok) router.refresh();
    else {
      setError("Reject failed.");
      setBusy(false);
    }
  }

  return (
    <article className="grid gap-4 rounded-lg border-2 border-[#b4821b] bg-[#C4AC89] p-4 text-[#3C0000] md:grid-cols-2">
      {/* Canonical bonus-name suggestions (freeform still allowed for cards/rare). */}
      <datalist id="bonus-catalog">
        {BONUS_CATALOG.map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>

      {/* Left: editable form (what will be saved). */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={parseScreenshot}
            disabled={parsing || !submission.imageUrl}
            className="rounded border border-[#b4821b] bg-white px-3 py-1 text-sm font-semibold hover:bg-[#b4821b] hover:text-black disabled:opacity-60"
          >
            {parsing ? "Reading screenshot…" : "Parse screenshot (OCR)"}
          </button>
          <span className="text-xs text-stone-600">
            Fills name, level &amp; the numbers. Stat types are in-game icons OCR can&apos;t read —
            pick each from the dropdown.
          </span>
        </div>

        <div className="flex gap-2">
          <label className="flex flex-1 flex-col gap-1 text-xs uppercase">
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} onBlur={checkExisting} className={fieldClass} />
          </label>
          <label className="flex flex-col gap-1 text-xs uppercase">
            Type
            <select value={type} onChange={(e) => setType(e.target.value)} onBlur={checkExisting} className={fieldClass}>
              {SLOTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1 text-xs uppercase">
            School
            <div className="flex flex-wrap gap-1">
              {["Any", ...SCHOOLS].map((s) => (
                <button
                  key={s}
                  type="button"
                  title={s}
                  aria-pressed={school === s}
                  onClick={() => setSchool(s)}
                  className={`rounded border p-0.5 ${
                    school === s ? "border-black bg-white" : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                >
                  <Image src={schoolIcon(s)} alt={s} width={24} height={24} className="h-6 w-6" />
                </button>
              ))}
            </div>
          </div>
          <label className="flex flex-col gap-1 text-xs uppercase">
            Level
            <input type="number" min={0} value={level} onChange={(e) => setLevel(e.target.value)} className={`${fieldClass} w-20`} />
          </label>
        </div>

        {checked &&
          (existing ? (
            <p className="text-xs text-amber-800">
              ⚠ Updates existing #{existing.id}: <span className="font-semibold">{existing.name}</span>{" "}
              (Lvl {existing.level}) — approving overwrites its bonuses.
              {name !== existing.name && (
                <button
                  type="button"
                  onClick={() => setName(existing.name)}
                  className="ml-1 underline"
                >
                  use this name
                </button>
              )}
            </p>
          ) : (
            <p className="text-xs text-green-800">✓ New item.</p>
          ))}

        {suggestions.length > 0 && (
          <p className="text-xs text-stone-700">
            Did you mean:{" "}
            {suggestions.map((s, i) => (
              <span key={s.id}>
                {i > 0 && ", "}
                <button
                  type="button"
                  onClick={() => {
                    setName(s.name);
                    setExisting({ id: s.id, name: s.name, level: s.level, bonuses: null });
                    setSuggestions([]);
                    setChecked(true);
                  }}
                  className="underline"
                >
                  {s.name} (Lvl {s.level})
                </button>
              </span>
            ))}
          </p>
        )}

        <p className="mt-1 text-xs font-semibold uppercase">Bonuses</p>
        <div className="flex flex-col gap-1">
          {bonusRows.map((r, i) => (
            <div key={i} className="flex gap-1">
              <input
                list="bonus-catalog"
                value={r.key}
                onChange={(e) => setRow(i, { key: e.target.value })}
                placeholder="Stat (e.g. Health)"
                className={`${fieldClass} flex-1`}
              />
              <input
                value={r.value}
                onChange={(e) => setRow(i, { value: e.target.value })}
                placeholder="+258 Max"
                className={`${fieldClass} w-28`}
              />
              <button
                type="button"
                onClick={() => setBonusRows((rows) => rows.filter((_, idx) => idx !== i))}
                aria-label="Remove bonus"
                className="px-2 text-stone-600 hover:text-[#3C0000]"
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setBonusRows((rows) => [...rows, { key: "", value: "" }])}
            className="self-start rounded border border-[#b4821b] px-2 py-1 text-xs hover:bg-white"
          >
            + Add bonus
          </button>
        </div>

        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={isAuctionable} onChange={(e) => setIsAuctionable(e.target.checked)} />
            Auctionable
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={isTradeable} onChange={(e) => setIsTradeable(e.target.checked)} />
            Tradeable
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={isSellable} onChange={(e) => setIsSellable(e.target.checked)} />
            Sellable
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={isRetired} onChange={(e) => setIsRetired(e.target.checked)} />
            Retired
          </label>
        </div>

        <p className="mt-1 text-xs font-semibold uppercase">Obtained by (optional)</p>
        <div className="flex flex-col gap-1">
          <input
            value={droppedBy}
            onChange={(e) => setDroppedBy(e.target.value)}
            placeholder="Dropped by (comma-separated)"
            className={fieldClass}
          />
          <input
            value={crownShop}
            onChange={(e) => setCrownShop(e.target.value)}
            placeholder="Crown Shop (e.g. 8995 Crowns)"
            className={fieldClass}
          />
          <input
            value={quest}
            onChange={(e) => setQuest(e.target.value)}
            placeholder="Quest name"
            className={fieldClass}
          />
          <input
            value={crafted}
            onChange={(e) => setCrafted(e.target.value)}
            placeholder="Crafted (recipe / where to learn)"
            className={fieldClass}
          />
        </div>

        {submission.note && <p className="mt-1 text-xs text-stone-700">Note: {submission.note}</p>}
        {error && <p className="text-sm text-red-800">{error}</p>}

        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={approve}
            disabled={busy}
            className="rounded bg-[#3C0000] px-4 py-2 font-semibold text-white hover:brightness-125 disabled:opacity-60"
          >
            Approve → add to database
          </button>
          <button
            type="button"
            onClick={reject}
            disabled={busy}
            className="rounded border border-[#b4821b] px-4 py-2 hover:bg-white disabled:opacity-60"
          >
            Reject
          </button>
        </div>
      </div>

      {/* Right: the submitted screenshot. */}
      <div className="flex items-start justify-center">
        {submission.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin tool; signed URL, not worth next/image config
          <img
            src={submission.imageUrl}
            alt="Submitted item screenshot"
            className="max-h-[28rem] w-auto rounded border border-black"
          />
        ) : (
          <p className="text-stone-600">No image.</p>
        )}
      </div>
    </article>
  );
}
