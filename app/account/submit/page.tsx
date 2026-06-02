"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Image from "next/image";
import { SLOT_TO_COLLECTION } from "@/lib/gear/types";
import exampleImg from "../../../public/DragoonsVibrantHelm.png";

const SLOTS = Object.keys(SLOT_TO_COLLECTION);
type Status = "idle" | "sending" | "done" | "error";

export default function SubmitGearPage() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);

  // Paste a screenshot directly with Ctrl/Cmd+V.
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) =>
        i.type.startsWith("image/"),
      );
      const pasted = item?.getAsFile();
      if (pasted) setFile(pasted);
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) {
      setError("Choose or paste a screenshot first.");
      setStatus("error");
      return;
    }
    const formEl = e.currentTarget;
    setStatus("sending");
    setError("");
    try {
      const fd = new FormData(formEl);
      fd.set("image", file); // use the state file (covers pasted images)
      const res = await fetch("/api/submit", { method: "POST", body: fd });
      if (res.ok) {
        formEl.reset();
        setFile(null);
        setStatus("done");
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Something went wrong.");
        setStatus("error");
      }
    } catch {
      setError("Network error — please try again.");
      setStatus("error");
    }
  }

  if (status === "done") {
    return (
      <div className="px-4 py-6">
        <h1 className="mb-3 text-2xl text-[#3C0000]">Thanks!</h1>
        <p className="mb-4 text-stone-700">
          Your submission is pending review. An admin will check it before it&apos;s added.
        </p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="rounded border-2 border-[#b4821b] bg-[#3C0000] px-4 py-2 text-white hover:bg-[#7a2323]"
        >
          Submit another
        </button>
      </div>
    );
  }

  const fieldClass = "rounded border border-[#b4821b] bg-white px-3 py-2 text-[#3C0000]";

  return (
    <div className="px-4 py-6">
      <h1 className="mb-2 text-2xl text-[#3C0000]">Submit gear</h1>
      <p className="mb-4 text-stone-700">
        Upload (or paste) a screenshot of an item&apos;s in-game tooltip. An admin reviews every
        submission before it&apos;s added to the database.
      </p>

      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-4 md:max-w-lg">
        {/* Honeypot — hidden from people, often filled by bots. */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

        <label className="flex flex-col gap-1 text-sm text-[#3C0000]">
          Item screenshot — choose a file, or press Ctrl/Cmd+V to paste
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className={fieldClass}
          />
        </label>

        {previewUrl && (
          <div>
            <p className="mb-1 text-xs text-stone-600">Selected image:</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
            <img src={previewUrl} alt="Selected screenshot" className="max-h-72 w-auto rounded border-2 border-[#b4821b]" />
          </div>
        )}

        <label className="flex flex-col gap-1 text-sm text-[#3C0000]">
          Item type (optional — the screenshot doesn&apos;t show the slot)
          <select name="type" defaultValue="" className={fieldClass}>
            <option value="">Not sure</option>
            {SLOTS.map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-[#3C0000]">
          Note (optional)
          <textarea
            name="note"
            rows={3}
            placeholder="Anything helpful — e.g. where it drops, or what to correct."
            className={fieldClass}
          />
        </label>

        <div>
          <button
            type="submit"
            disabled={status === "sending"}
            className="rounded-lg border-2 border-[#b4821b] bg-[#3C0000] px-5 py-2 text-white hover:bg-[#7a2323] disabled:opacity-60"
          >
            {status === "sending" ? "Submitting…" : "Submit"}
          </button>
          {status === "error" && <p className="mt-2 text-red-800">{error}</p>}
        </div>
        </form>

        <figure className="md:w-56 md:shrink-0">
          <Image
            src={exampleImg}
            alt="Example: an item's in-game tooltip"
            className="h-auto w-56 rounded border-2 border-[#b4821b]"
            placeholder="blur"
          />
          <figcaption className="mt-1 text-xs text-stone-600">
            Example — a clear shot of the item&apos;s tooltip like this is perfect.
          </figcaption>
        </figure>
      </div>
    </div>
  );
}
