import Link from "next/link";

// Placeholder account area. User accounts are future; for now it hosts the
// gear-submission flow (and later: your wizards, builds, reviews).
export default function AccountPage() {
  return (
    <div className="px-4 py-6">
      <h1 className="mb-4 text-2xl text-[#3C0000]">Account</h1>
      <p className="mb-6 max-w-prose text-stone-700">
        User accounts are coming. For now, this is where you can contribute gear.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/account/submit"
          className="inline-block rounded-lg border-2 border-[#b4821b] bg-[#3C0000] px-5 py-3 text-white hover:bg-[#7a2323]"
        >
          Submit gear
        </Link>
        <Link
          href="/account/review"
          className="inline-block rounded-lg border-2 border-[#b4821b] px-5 py-3 text-[#3C0000] hover:bg-[#C4AC89]"
        >
          Review submissions (admin)
        </Link>
        <Link
          href="/account/loadout-review"
          className="inline-block rounded-lg border-2 border-[#b4821b] px-5 py-3 text-[#3C0000] hover:bg-[#C4AC89]"
        >
          Review loadouts (admin)
        </Link>
      </div>
    </div>
  );
}
