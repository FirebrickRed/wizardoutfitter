"use client";

import { useEffect, useRef, useState } from "react";
import { SLOT_TO_COLLECTION } from "@/lib/gear/types";
import { SCHOOLS } from "@/lib/gear/filter-params";
import { BONUS_CATALOG } from "@/lib/gear/bonus-catalog";
import { parseWikiListNames, parseWikiItemHtml } from "@/lib/gear/parse-wiki-html";

const SLOTS = Object.keys(SLOT_TO_COLLECTION);
const SCHOOL_OPTS = ["Any", ...SCHOOLS];
const field = "rounded-md border border-gold/70 bg-white px-2 py-1 text-sm text-ink";
const btn =
  "rounded-md border border-gold/60 bg-rust px-3 py-1.5 font-display text-sm tracking-wide text-white transition-[background-color,transform] duration-150 hover:bg-ink active:scale-95 active:bg-ink disabled:opacity-60";
const btnGhost = "rounded-md border border-gold px-3 py-1.5 text-sm text-ink hover:bg-parchment disabled:opacity-60";

type Coverage = {
  present: { id: number; name: string; level: number; stale: boolean; incomplete: boolean }[];
  missing: string[];
  dbCount: number;
};
type Row = { key: string; value: string; unknown?: boolean };
type Selected = { name: string; level: number | null; present: boolean; stale?: boolean };
type Obtained = { DroppedBy?: string[]; CrownShop?: string; QuestItem?: string; Crafted?: string; CardPack?: string };
type CurrentRow = {
  name?: string;
  level?: number;
  school?: string;
  bonuses?: Record<string, string> | null;
  obtained_by?: Obtained | null;
  is_tradeable?: boolean;
  is_auctionable?: boolean;
  source?: string;
  sockets?: string[] | null;
  incomplete?: boolean;
  incomplete_note?: string | null;
};

export default function ImportWorkbench() {
  const [slot, setSlot] = useState(SLOTS[0]);
  const [listHtml, setListHtml] = useState("");
  const [listImage, setListImage] = useState<File | null>(null);
  const [coverageBusy, setCoverageBusy] = useState(false);
  const [coverage, setCoverage] = useState<Coverage | null>(null);
  const [err, setErr] = useState("");

  const [selected, setSelected] = useState<Selected | null>(null);
  const [current, setCurrent] = useState<CurrentRow | null>(null);

  const [itemHtml, setItemHtml] = useState("");
  const [name, setName] = useState("");
  const [level, setLevel] = useState("");
  const [school, setSchool] = useState("Any");
  const [type, setType] = useState(SLOTS[0]);
  const [rows, setRows] = useState<Row[]>([]);
  const [droppedBy, setDroppedBy] = useState("");
  const [crownShop, setCrownShop] = useState("");
  const [quest, setQuest] = useState("");
  const [crafted, setCrafted] = useState("");
  const [cardPack, setCardPack] = useState("");
  const [socketsText, setSocketsText] = useState(""); // comma-separated, editable
  const [incomplete, setIncomplete] = useState(false);
  const [incompleteNote, setIncompleteNote] = useState("");
  const editRef = useRef<HTMLDivElement>(null);
  const [isTradeable, setIsTradeable] = useState(true);
  const [isAuctionable, setIsAuctionable] = useState(true);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  // Scroll the edit panel into view when an item is picked.
  useEffect(() => {
    if (selected) editRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selected]);

  async function checkCoverage() {
    setCoverageBusy(true);
    setErr("");
    setSelected(null);
    try {
      let names: string[] = [];
      if (listImage) {
        const { default: Tesseract } = await import("tesseract.js");
        const { data } = await Tesseract.recognize(listImage, "eng");
        names = data.text
          .split("\n")
          .map((l) => l.trim())
          .filter((l) => l.length > 2 && /[a-z]/i.test(l));
      } else {
        names = parseWikiListNames(listHtml);
      }
      if (names.length === 0) throw new Error("No item names found — paste the category page HTML (or a clearer image).");
      const res = await fetch("/api/admin/coverage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slot, names }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "coverage check failed");
      setCoverage(data);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "failed");
    } finally {
      setCoverageBusy(false);
    }
  }

  async function selectItem(s: Selected) {
    setSelected(s);
    setSaveMsg("");
    setItemHtml("");
    setRows([]);
    setName(s.name);
    setLevel(s.level != null ? String(s.level) : "");
    setSchool("Any");
    setType(slot);
    setDroppedBy("");
    setCrownShop("");
    setQuest("");
    setCrafted("");
    setCardPack("");
    setSocketsText("");
    setIncomplete(false);
    setIncompleteNote("");
    setCurrent(null);
    if (s.present) {
      try {
        const url = `/api/admin/gear-lookup?type=${encodeURIComponent(slot)}&name=${encodeURIComponent(s.name)}&level=${encodeURIComponent(s.level ?? "")}`;
        const res = await fetch(url);
        const data = await res.json();
        const ex = (data?.exact as CurrentRow) ?? null;
        setCurrent(ex);
        // Carry existing sockets + incomplete flag forward so they aren't lost on update.
        if (ex?.sockets?.length) setSocketsText(ex.sockets.join(", "));
        if (ex?.incomplete) setIncomplete(true);
        if (ex?.incomplete_note) setIncompleteNote(ex.incomplete_note);
      } catch {
        setCurrent(null);
      }
    }
  }

  function parseItem() {
    setSaveMsg("");
    setErr("");
    try {
      const p = parseWikiItemHtml(itemHtml);
      if (p.name) setName(p.name);
      if (p.level != null) setLevel(String(p.level));
      if (p.school) setSchool(p.school);
      setType(slot); // we know the slot from the list we're working through
      setRows(p.bonuses.map((b) => ({ key: b.stat, value: b.value, unknown: b.unknown })));
      if (p.droppedBy.length) setDroppedBy(p.droppedBy.join(", "));
      if (p.cardPack) setCardPack(p.cardPack);
      if (p.crafted) setCrafted(p.crafted);
      if (p.questItem) setQuest(p.questItem);
      setSocketsText(p.sockets.join(", "));
      if (p.isTradeable != null) setIsTradeable(p.isTradeable);
      if (p.isAuctionable != null) setIsAuctionable(p.isAuctionable);
    } catch (e) {
      setErr(`Parse failed: ${e instanceof Error ? e.message : "unknown"}`);
    }
  }

  async function save() {
    if (!name.trim()) {
      setErr("Name is required.");
      return;
    }
    setSaveBusy(true);
    setErr("");
    setSaveMsg("");
    try {
      const bonuses: Record<string, string> = {};
      for (const r of rows) if (r.key.trim()) bonuses[r.key.trim()] = r.value;
      const obtainedBy: Record<string, unknown> = {};
      const drops = droppedBy.split(",").map((s) => s.trim()).filter(Boolean);
      if (drops.length) obtainedBy.DroppedBy = drops;
      if (crownShop.trim()) obtainedBy.CrownShop = crownShop.trim();
      if (quest.trim()) obtainedBy.QuestItem = quest.trim();
      if (crafted.trim()) obtainedBy.Crafted = crafted.trim();
      if (cardPack.trim()) obtainedBy.CardPack = cardPack.trim();
      const socketList = socketsText.split(",").map((s) => s.trim()).filter(Boolean);
      const res = await fetch("/api/admin/approve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          type,
          school,
          level: Number(level) || 0,
          bonuses,
          obtainedBy: Object.keys(obtainedBy).length ? obtainedBy : null,
          isTradeable,
          isAuctionable,
          isSellable: true,
          isRetired: false,
          sockets: socketList,
          incomplete,
          incompleteNote,
          source: "import",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "save failed");
      setSaveMsg(`Saved ✓ (${selected?.present ? "updated" : "added"})`);
      // Reflect it in the coverage grid: now present & no longer stale.
      if (selected && coverage) {
        setCoverage({
          ...coverage,
          missing: coverage.missing.filter((m) => m !== selected.name),
          present: coverage.present.some((p) => p.name === selected.name)
            ? coverage.present.map((p) => (p.name === selected.name ? { ...p, stale: false, incomplete } : p))
            : [...coverage.present, { id: data.gearId ?? 0, name: selected.name, level: Number(level) || 0, stale: false, incomplete }],
        });
        setSelected({ ...selected, present: true, stale: false });
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "save failed");
    } finally {
      setSaveBusy(false);
    }
  }

  const setRow = (i: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const yn = (b?: boolean) => (b === false ? "No" : b === true ? "Yes" : "—");
  const obSummary = (ob?: Obtained | null) => {
    if (!ob) return "";
    const parts: string[] = [];
    if (ob.DroppedBy?.length)
      parts.push(`Dropped by ${ob.DroppedBy.length} (${ob.DroppedBy.slice(0, 3).join(", ")}${ob.DroppedBy.length > 3 ? "…" : ""})`);
    if (ob.CrownShop) parts.push(`Crown Shop: ${ob.CrownShop}`);
    if (ob.QuestItem) parts.push(`Quest: ${ob.QuestItem}`);
    if (ob.Crafted) parts.push(`Crafted: ${ob.Crafted}`);
    if (ob.CardPack) parts.push(`Card Pack: ${ob.CardPack}`);
    return parts.join(" · ");
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-3xl text-ink">Import / coverage</h1>
        <p className="mt-1 max-w-prose text-sm text-bark-dark">
          Paste a Wizard101 Central <strong>category page</strong> to see what we have vs. what&apos;s
          missing, then paste an individual <strong>item page</strong> to add or refresh it. Pasted
          HTML only — no scraping.
        </p>
      </div>

      <details className="rounded-lg border border-gold/50 bg-parchment p-3 text-sm text-ink">
        <summary className="cursor-pointer font-semibold">How to get the HTML to paste</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-bark-dark">
          <li>Open the WC page in your browser (the category list, or an item page).</li>
          <li>Right-click → <strong>View Page Source</strong> (or press Ctrl+U).</li>
          <li>Select all (Ctrl+A), copy (Ctrl+C), and paste into the box here.</li>
          <li>HTML is far more accurate than an image — use it whenever you can.</li>
        </ol>
      </details>

      {/* Step 1: coverage */}
      <section className="rounded-lg border border-gold/60 bg-parchment p-4">
        <div className="mb-2 flex items-center gap-3">
          <span className="font-display text-lg text-ink">1 · Coverage</span>
          <label className="text-sm text-ink">
            Slot{" "}
            <select value={slot} onChange={(e) => setSlot(e.target.value)} className={field}>
              {SLOTS.map((s) => (
                <option key={s} value={s} className="capitalize">
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
        <textarea
          value={listHtml}
          onChange={(e) => setListHtml(e.target.value)}
          placeholder="Paste the category page HTML here…"
          rows={4}
          className={`${field} w-full font-mono text-xs`}
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <label className="text-xs text-bark-dark">
            …or an image:{" "}
            <input type="file" accept="image/*" onChange={(e) => setListImage(e.target.files?.[0] ?? null)} />
          </label>
          <button type="button" onClick={checkCoverage} disabled={coverageBusy} className={btn}>
            {coverageBusy ? "Checking…" : "Check coverage"}
          </button>
          {err && <span className="text-sm text-red-800">{err}</span>}
        </div>

        {coverage && (
          <div className="mt-3">
            <p className="mb-2 text-sm text-bark-dark">
              {coverage.present.length} in DB · {coverage.present.filter((p) => p.stale).length} stale ·{" "}
              {coverage.present.filter((p) => p.incomplete).length} incomplete · {coverage.missing.length} missing{" "}
              <span className="text-xs">({coverage.dbCount} {slot} total in DB)</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {coverage.present.map((p, i) => (
                <button
                  key={`p-${i}-${p.id}`}
                  type="button"
                  onClick={() => selectItem({ name: p.name, level: p.level, present: true, stale: p.stale })}
                  className={`rounded-full border px-2 py-0.5 text-xs transition hover:-translate-y-px hover:ring-2 hover:ring-gold ${
                    p.incomplete
                      ? "border-amber-600 bg-amber-500/20 text-amber-800"
                      : p.stale
                        ? "border-gold bg-gold/20 text-bark-dark"
                        : "border-green-700/40 bg-green-700/15 text-green-900"
                  }`}
                  title={p.incomplete ? "Marked incomplete — revisit" : p.stale ? "In DB, but never human-verified (stale)" : "In DB"}
                >
                  {p.incomplete ? "⚑ " : p.stale ? "● " : "✓ "}
                  {p.name}
                </button>
              ))}
              {coverage.missing.map((m, i) => (
                <button
                  key={`m-${i}-${m}`}
                  type="button"
                  onClick={() => selectItem({ name: m, level: null, present: false })}
                  className="rounded-full border border-red-800/40 bg-red-800/15 px-2 py-0.5 text-xs text-red-900 transition hover:-translate-y-px hover:ring-2 hover:ring-gold"
                  title="Not in DB"
                >
                  + {m}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-bark-dark">
              ✓ green = have it · ⚑ amber = marked incomplete · ● gold = stale (unverified) ·
              red = missing. Click any to add/refresh.
            </p>
          </div>
        )}
      </section>

      {/* Step 2: per-item add/update */}
      {selected && (
        <section ref={editRef} className="rounded-lg border border-gold/60 bg-parchment p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="font-display text-lg text-ink">2 · {selected.present ? "Refresh" : "Add"}</span>
            <span className="font-semibold text-ink">{selected.name}</span>
            {selected.present && !selected.stale && <span className="text-xs text-green-800">(in DB)</span>}
            {selected.stale && <span className="text-xs text-bark-dark">(stale)</span>}
          </div>

          <textarea
            value={itemHtml}
            onChange={(e) => setItemHtml(e.target.value)}
            placeholder="Paste THIS item's page HTML here, then Parse…"
            rows={3}
            className={`${field} w-full font-mono text-xs`}
          />
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={parseItem} disabled={!itemHtml.trim()} className={btnGhost}>
              Parse HTML
            </button>
          </div>

          {rows.length > 0 || name ? (
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {/* New / editable */}
              <div className="flex flex-col gap-2">
                <p className="text-xs font-semibold uppercase text-bark-dark">New (edit before saving)</p>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className={field} />
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    placeholder="Level"
                    className={`${field} w-20`}
                  />
                  <select value={school} onChange={(e) => setSchool(e.target.value)} className={field}>
                    {SCHOOL_OPTS.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <select value={type} onChange={(e) => setType(e.target.value)} className={`${field} capitalize`}>
                    {SLOTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <p className="mt-1 text-xs font-semibold uppercase text-bark-dark">Bonuses</p>
                {rows.map((r, i) => (
                  <div key={i} className="flex items-center gap-1">
                    <input
                      list="wo-bonus-catalog"
                      value={r.key}
                      onChange={(e) => setRow(i, { key: e.target.value, unknown: false })}
                      placeholder="Stat"
                      className={`${field} flex-1 ${r.unknown ? "border-2 border-amber-500" : ""}`}
                      title={r.unknown ? "Unrecognized icon — check this one" : ""}
                    />
                    <input
                      value={r.value}
                      onChange={(e) => setRow(i, { value: e.target.value })}
                      placeholder="+0"
                      className={`${field} w-20`}
                    />
                    <button
                      type="button"
                      onClick={() => setRows((rs) => rs.filter((_, idx) => idx !== i))}
                      className="px-1 text-stone-500 hover:text-ink"
                      aria-label="Remove"
                    >
                      ×
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setRows((rs) => [...rs, { key: "", value: "" }])}
                  className="self-start text-xs text-ink underline"
                >
                  + add bonus
                </button>

                <p className="mt-1 text-xs font-semibold uppercase text-bark-dark">Obtained by</p>
                <input
                  value={droppedBy}
                  onChange={(e) => setDroppedBy(e.target.value)}
                  placeholder="Dropped by (comma-separated) — auto-filled"
                  className={field}
                />
                <input
                  value={crownShop}
                  onChange={(e) => setCrownShop(e.target.value)}
                  placeholder="Crown Shop"
                  className={field}
                />
                <input
                  value={quest}
                  onChange={(e) => setQuest(e.target.value)}
                  placeholder="Quest"
                  className={field}
                />
                <input
                  value={crafted}
                  onChange={(e) => setCrafted(e.target.value)}
                  placeholder="Crafted (recipe / station)"
                  className={field}
                />
                <input
                  value={cardPack}
                  onChange={(e) => setCardPack(e.target.value)}
                  placeholder="Card Pack — auto-filled"
                  className={field}
                />
                <div className="flex gap-4 text-sm text-ink">
                  <label className="flex items-center gap-1">
                    <input type="checkbox" checked={isTradeable} onChange={(e) => setIsTradeable(e.target.checked)} />
                    Tradeable
                  </label>
                  <label className="flex items-center gap-1">
                    <input type="checkbox" checked={isAuctionable} onChange={(e) => setIsAuctionable(e.target.checked)} />
                    Auctionable
                  </label>
                </div>
                <input
                  value={socketsText}
                  onChange={(e) => setSocketsText(e.target.value)}
                  placeholder="Sockets (comma-separated, e.g. Sword, Power, Tear) — auto-filled, editable"
                  className={field}
                />
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" checked={incomplete} onChange={(e) => setIncomplete(e.target.checked)} />
                  Mark incomplete (revisit later)
                </label>
                {incomplete && (
                  <input
                    value={incompleteNote}
                    onChange={(e) => setIncompleteNote(e.target.value)}
                    placeholder="What needs checking? (e.g. verify the card)"
                    className={field}
                  />
                )}
              </div>

              {/* Current (before) — the full record we'd be updating. */}
              <div className="flex flex-col gap-2">
                <p className="text-xs font-semibold uppercase text-bark-dark">Current in DB</p>
                {!selected.present || !current ? (
                  <p className="text-sm text-bark-dark">Not in the database yet.</p>
                ) : (
                  <div className="space-y-1 rounded-md border border-gold/40 bg-white/60 p-2 text-sm text-ink">
                    <p>
                      <span className="text-bark-dark">School:</span> {current.school ?? "—"} ·{" "}
                      <span className="text-bark-dark">Level:</span> {current.level ?? "—"}
                    </p>
                    <p className="text-bark-dark">Bonuses:</p>
                    {current.bonuses && Object.keys(current.bonuses).length > 0 ? (
                      <dl className="pl-2">
                        {Object.entries(current.bonuses).map(([k, v]) => (
                          <div key={k} className="flex justify-between gap-2">
                            <dt className="text-bark-dark">{k}</dt>
                            <dd className="font-semibold">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p className="pl-2 text-bark-dark">none</p>
                    )}
                    <p>
                      <span className="text-bark-dark">Obtained by:</span> {obSummary(current.obtained_by) || "—"}
                    </p>
                    <p>
                      <span className="text-bark-dark">Tradeable:</span> {yn(current.is_tradeable)} ·{" "}
                      <span className="text-bark-dark">Auctionable:</span> {yn(current.is_auctionable)}
                    </p>
                    {current.sockets?.length ? (
                      <p>
                        <span className="text-bark-dark">Sockets:</span> {current.sockets.join(", ")}
                      </p>
                    ) : null}
                    {current.incomplete ? (
                      <p className="font-semibold text-amber-700">
                        ⚑ Incomplete{current.incomplete_note ? `: ${current.incomplete_note}` : ""}
                      </p>
                    ) : null}
                    <p className="text-xs text-bark-dark">source: {current.source ?? "—"}</p>
                  </div>
                )}
              </div>
            </div>
          ) : null}

          <div className="mt-3 flex items-center gap-3">
            <button type="button" onClick={save} disabled={saveBusy || !name.trim()} className={btn}>
              {saveBusy ? "Saving…" : selected.present ? "Save changes" : "Add to database"}
            </button>
            {saveMsg && <span className="text-sm font-semibold text-green-800">{saveMsg}</span>}
            {err && <span className="text-sm text-red-800">{err}</span>}
          </div>
        </section>
      )}

      <datalist id="wo-bonus-catalog">
        {BONUS_CATALOG.map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>
    </div>
  );
}
