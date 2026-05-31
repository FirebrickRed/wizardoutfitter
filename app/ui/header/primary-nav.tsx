"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Nav item with dividers on both sides; lines go white and bg dark red on hover/active.
const item =
  "relative flex items-center px-5 py-4 hover:bg-[#3C0000] hover:text-white " +
  "before:absolute before:left-0 before:top-1/2 before:h-3/4 before:w-0.5 before:-translate-y-1/2 before:bg-black/40 hover:before:bg-white " +
  "after:absolute after:right-0 after:top-1/2 after:h-3/4 after:w-0.5 after:-translate-y-1/2 after:bg-black/40 hover:after:bg-white";
const active = "bg-[#3C0000] text-white before:bg-white after:bg-white";

export default function PrimaryNav() {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label="Primary"
      className="sticky flex items-stretch border-b text-xl text-black bg-[#896646]"
    >
      <Link href="/" className="flex items-center px-5 py-3 text-2xl text-white">
        Wizard Outfitter
      </Link>
      <Link
        href="/loadouts"
        aria-current={isActive("/loadouts") ? "page" : undefined}
        className={`${item} ${isActive("/loadouts") ? active : ""}`}
      >
        Loadouts
      </Link>
      <Link
        href="/backpack/hats"
        aria-current={isActive("/backpack") ? "page" : undefined}
        className={`${item} ${isActive("/backpack") ? active : ""}`}
      >
        Backpack
      </Link>
      <Link
        href="/account"
        aria-current={isActive("/account") ? "page" : undefined}
        className={`${item} ml-auto mr-8 ${isActive("/account") ? active : ""}`}
      >
        Account
      </Link>
    </nav>
  );
}
