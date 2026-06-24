import Link from "next/link";
import YourSubmissions from "@/app/ui/account/your-submissions";

// Placeholder account area. User accounts are future; for now it hosts the
// gear-submission flow (and later: your wizards, builds, reviews).
export default function AccountPage() {
  return (
    <div className="px-4 py-6">
      <h1 className="font-display mb-4 text-3xl text-ink">Account</h1>
      <p className="mb-6 max-w-prose text-bark-dark">
        User accounts are coming. For now, this is where you can contribute gear.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/account/submit"
          className="inline-block rounded-lg border border-gold/60 bg-rust px-5 py-3 font-display tracking-wide text-white transition-[background-color,transform] duration-150 hover:bg-ink active:scale-95 active:bg-ink"
        >
          Submit gear
        </Link>
        <Link
          href="/account/review"
          className="inline-block rounded-lg border border-gold bg-parchment px-5 py-3 font-display tracking-wide text-ink transition-colors hover:bg-sand"
        >
          Review submissions (admin)
        </Link>
        <Link
          href="/account/loadout-review"
          className="inline-block rounded-lg border border-gold bg-parchment px-5 py-3 font-display tracking-wide text-ink transition-colors hover:bg-sand"
        >
          Review loadouts (admin)
        </Link>
        <Link
          href="/account/import"
          className="inline-block rounded-lg border border-gold bg-parchment px-5 py-3 font-display tracking-wide text-ink transition-colors hover:bg-sand"
        >
          Import / coverage (admin)
        </Link>
      </div>

      <YourSubmissions />
    </div>
  );
}
