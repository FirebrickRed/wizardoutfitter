"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Three states from the mock: default (transparent + dark text + side dividers),
// hover (lighter maroon fill), selected (darker maroon fill). No underline.
const item =
  "font-display relative flex items-center px-5 py-4 tracking-wide transition-[color,background-color,transform] duration-150 hover:bg-rust hover:text-white active:scale-[0.97] " +
  "before:absolute before:left-0 before:top-1/2 before:h-3/4 before:w-0.5 before:-translate-y-1/2 before:bg-black/40 before:transition-colors hover:before:bg-white " +
  "after:absolute after:right-0 after:top-1/2 after:h-3/4 after:w-0.5 after:-translate-y-1/2 after:bg-black/40 after:transition-colors hover:after:bg-white";
const active = "bg-ink text-white before:bg-white after:bg-white hover:bg-ink";

export default function PrimaryNav() {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label="Primary"
      className="sticky top-0 z-30 flex items-stretch border-b-2 border-bark-dark bg-bark text-xl text-black shadow-md"
    >
      <Link
        href="/"
        className="font-display text-game flex items-center px-5 py-3 text-2xl tracking-wide text-white transition-[color,transform] duration-150 hover:text-gold-light active:scale-[0.97]"
      >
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
