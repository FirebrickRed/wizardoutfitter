"use client";

import { useState, type FormEvent } from "react";
import type { Wizard } from "@/lib/wizards/types";

/**
 * "Publish as loadout" for the active wizard — snapshots its equipped gear and
 * submits it as a pending community loadout (an admin approves before it shows).
 */
export default function PublishLoadout({ wizard }: { wizard: Wizard }) {
  const equipped = wizard.equipped ?? {};
  const equippedCount = Object.keys(equipped).length;

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<"stats" | "style">("stats");
  const [author, setAuthor] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");

  const fieldClass = "rounded border border-black bg-white px-2 py-1 text-xs text-[#3C0000]";

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Give the loadout a title.");
      return;
    }
    const items = Object.fromEntries(
      Object.entries(equipped).map(([slot, it]) => [
        slot,
        { gear_id: it.id, name: it.Name, school: it.School },
      ]),
    );
    setStatus("sending");
    setError("");
    const res = await fetch("/api/loadouts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title,
        kind,
        author,
        note,
        school: wizard.school,
        level: wizard.level,
        items,
      }),
    });
    if (res.ok) {
      setStatus("done");
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Publish failed.");
      setStatus("error");
    }
  }

  if (equippedCount === 0) return null; // nothing to publish yet

  if (status === "done") {
    return <p className="mt-2 text-xs text-green-800">Published — pending review. Thanks!</p>;
  }

  return (
    <div className="mt-2">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded border border-black bg-[#C4AC89] px-2 py-1 text-xs hover:bg-[#896646] hover:text-white"
        >
          Publish as loadout
        </button>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-1">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Loadout title"
            className={fieldClass}
          />
          <div className="flex gap-3 text-xs">
            <label className="flex items-center gap-1">
              <input type="radio" checked={kind === "stats"} onChange={() => setKind("stats")} /> Stats
            </label>
            <label className="flex items-center gap-1">
              <input type="radio" checked={kind === "style"} onChange={() => setKind("style")} /> Style
            </label>
          </div>
          <input
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Your name (optional)"
            className={fieldClass}
          />
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Note (optional)"
            className={fieldClass}
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={status === "sending"}
              className="rounded bg-[#896646] px-2 py-1 text-xs font-semibold text-white disabled:opacity-60"
            >
              {status === "sending" ? "Publishing…" : "Publish"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded border border-black px-2 py-1 text-xs hover:bg-white"
            >
              Cancel
            </button>
          </div>
          {status === "error" && <p className="text-xs text-red-800">{error}</p>}
        </form>
      )}
    </div>
  );
}
