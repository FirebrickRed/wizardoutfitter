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
    <nav aria-label={label} className="sticky flex justify-around border-b text-xl items-stretch text-black bg-[#896646]">
      {links.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`relative flex items-center px-5 py-4 hover:bg-[#3C0000] hover:text-white before:absolute before:left-0 before:top-1/2 before:h-3/4 before:w-0.5 before:-translate-y-1/2 before:bg-black/40 hover:before:bg-white after:absolute after:right-0 after:top-1/2 after:h-3/4 after:w-0.5 after:-translate-y-1/2 after:bg-black/40 hover:after:bg-white ${isActive ? "bg-[#3C0000] text-white before:bg-white after:bg-white" : ""}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
