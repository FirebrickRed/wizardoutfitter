import Link from "next/link";

// Placeholder landing page — a branded hero + CTA. Content to be fleshed out.
export default function Home() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-6 px-6 py-20 text-center">
      <h1 className="text-5xl text-[#3C0000] sm:text-6xl">Wizard Outfitter</h1>
      <p className="max-w-xl text-lg leading-8 text-stone-700">
        Browse Wizard101 gear, filter by the stats that matter, and build loadouts
        for your wizards.
      </p>
      <Link
        href="/backpack/hats"
        className="rounded-lg border-2 border-[#b4821b] bg-[#3C0000] px-6 py-3 text-lg text-white hover:bg-[#7a2323]"
      >
        Browse Gear
      </Link>
    </div>
  );
}
