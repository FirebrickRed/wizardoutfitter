import Link from "next/link";

// Placeholder landing page — a branded hero + CTA. Content to be fleshed out.
export default function Home() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-6 px-6 py-20 text-center">
      <h1 className="font-display text-game text-5xl text-ink sm:text-7xl">Wizard Outfitter</h1>
      <span className="h-1 w-24 rounded-full bg-gold" aria-hidden />
      <p className="max-w-xl text-lg leading-8 text-bark-dark">
        Browse Wizard101 gear, filter by the stats that matter, and build loadouts
        for your wizards.
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/backpack/hats"
          className="rounded-lg border border-gold/70 bg-rust px-6 py-3 font-display text-lg tracking-wide text-white shadow-md transition-[background-color,transform] duration-150 hover:bg-ink active:scale-95 active:bg-ink"
        >
          Browse Gear
        </Link>
        <Link
          href="/loadouts/stats"
          className="rounded-lg border border-gold/70 bg-parchment px-6 py-3 font-display text-lg tracking-wide text-ink shadow-md transition-colors hover:bg-sand"
        >
          Browse Loadouts
        </Link>
      </div>
    </div>
  );
}
