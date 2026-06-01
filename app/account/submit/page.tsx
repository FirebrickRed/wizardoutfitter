"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import exampleImg from "../../../public/DragoonsVibrantHelm.png";

type Status = "idle" | "sending" | "done" | "error";

export default function SubmitGearPage() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    setStatus("sending");
    setError("");
    try {
      const res = await fetch("/api/submit", { method: "POST", body: new FormData(formEl) });
      if (res.ok) {
        formEl.reset();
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
    <div className="max-w-lg px-4 py-6">
      <h1 className="mb-2 text-2xl text-[#3C0000]">Submit gear</h1>
      <p className="mb-4 text-stone-700">
        Upload a screenshot of an item&apos;s in-game tooltip. An admin reviews every
        submission before it&apos;s added to the database.
      </p>

      <figure className="mb-5">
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

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {/* Honeypot — hidden from people, often filled by bots. */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />

        <label className="flex flex-col gap-1 text-sm text-[#3C0000]">
          Item screenshot (PNG/JPG/WebP, under 5 MB)
          <input
            type="file"
            name="image"
            accept="image/png,image/jpeg,image/webp"
            required
            className={fieldClass}
          />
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
    </div>
  );
}
