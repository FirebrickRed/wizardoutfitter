"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type SectionLink = {
  href: string;
  label: string;
};

type SectionNavProps = {
  label: string;
  links: SectionLink[];
};

export default function SectionNav({ label, links }: SectionNavProps) {
  const pathname = usePathname();

  return (
    <nav
      aria-label={label}
      className="sticky top-0 z-20 flex items-stretch justify-around border-b border-bark-dark bg-bark text-lg text-black shadow-[inset_0_3px_6px_-4px_rgb(0_0_0/0.5)]"
    >
      {links.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`font-display relative flex items-center px-5 py-3 tracking-wide transition-[color,background-color,transform] duration-150 hover:bg-rust hover:text-white active:scale-[0.97] before:absolute before:left-0 before:top-1/2 before:h-3/4 before:w-0.5 before:-translate-y-1/2 before:bg-black/40 before:transition-colors hover:before:bg-white after:absolute after:right-0 after:top-1/2 after:h-3/4 after:w-0.5 after:-translate-y-1/2 after:bg-black/40 after:transition-colors hover:after:bg-white ${isActive ? "bg-ink text-white before:bg-white after:bg-white hover:bg-ink" : ""}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
