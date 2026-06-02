"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import PrimaryNav from "./primary-nav";
import SectionNav from "./section-nav";

const backpackLinks = [
  { href: "/backpack/hats", label: "Hats" },
  { href: "/backpack/robes", label: "Robes" },
  { href: "/backpack/boots", label: "Boots" },
  { href: "/backpack/wands", label: "Wands" },
  { href: "/backpack/athames", label: "Athames" },
  { href: "/backpack/amulets", label: "Amulets" },
  { href: "/backpack/rings", label: "Rings" },
  { href: "/backpack/decks", label: "Decks" },
];

const loadoutLinks = [
  { href: "/loadouts/stats", label: "Stats" },
  { href: "/loadouts/style", label: "Style" },
  { href: "/loadouts/saved", label: "Saved" },
  { href: "/loadouts/mine", label: "Mine" },
];


type SectionLink = {
  href: string;
  label: string;
};

type HeaderProps = {
  sectionLabel?: string;
  sectionLinks?: SectionLink[];
};

export default function Header({}: HeaderProps) {
  const segment = useSelectedLayoutSegments()[0];
  
  let sectionLabel: string | null = null;
  let sectionLinks: { href: string; label: string }[] = [];

  if (segment === "backpack") {
    sectionLabel = "Backpack categories";
    sectionLinks = backpackLinks;
  }

  if (segment === "loadouts") {
    sectionLabel = "Loadout navigation";
    sectionLinks = loadoutLinks;
  }

  return (
    <header className="">
      <PrimaryNav />

      {sectionLinks.length > 0 && (
        <SectionNav label={sectionLabel ?? "Section"} links={sectionLinks} />
      )}
    </header>
  )
}