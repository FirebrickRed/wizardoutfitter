"use client";

import { useState } from "react";
import Image from "next/image";
// Import pure helpers/types directly from `types` (not the `@/lib/gear` barrel):
// the barrel re-exports the Firestore repository, which would pull the
// server-only Admin SDK into this Client Component's bundle.
import { schoolIcon, displayName, type GearItem } from "@/lib/gear/types";
import { useWizards } from "@/lib/wizards/use-wizards";
import { useCompareMode } from "@/lib/ui/use-compare-mode";
import { parseBonusValue } from "@/lib/wizards/stats";

/**
 * A single gear item rendered as a card.
 *
 * Header: name + level, with the school symbol in a gold-ringed badge. Body
 * shows one "face" at a time; the footer arrows cycle through faces (bonuses,
 * then sale/obtain details). Interactivity is why this is a Client Component —
 * the data fetching stays on the server.
 */

function yesNo(value: boolean | undefined): string {
  return value ? "Yes" : "No";
}

// School crest with a gold ring hugging the icon itself — the card's anchor.
function SchoolBadge({ school }: { school: string }) {
  return (
    <Image
      src={schoolIcon(school)}
      alt={`${school} school`}
      width={36}
      height={36}
      className="h-9 w-9 shrink-0 rounded-full bg-ink-deep ring-2 ring-gold/80"
    />
  );
}

// Bonus keys ending in "Card" are spell cards the item grants (e.g.
// "Catch of the Day Card": "+1") — shown in their own section, not as stats.
const isCardBonus = (name: string) => /\bcard\s*$/i.test(name);
const cardLabel = (name: string) => name.replace(/\s*card\s*$/i, "");

// Spell cards an item grants, listed at the bottom of the card.
function CardsBlock({ cards }: { cards: [string, string][] }) {
  if (cards.length === 0) return null;
  return (
    <div className="mt-3 border-t border-gold/30 pt-2">
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-amber-100/60">
        Cards
      </p>
      <ul className="space-y-1 text-sm">
        {cards.map(([name, value]) => (
          <li key={name} className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-amber-50">{cardLabel(name)}</span>
            <span className="shrink-0 font-bold tabular-nums text-gold-light">{value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BonusesFace({ item, compareTo }: { item: GearItem; compareTo?: GearItem | null }) {
  const own = item.Bonuses ?? {};
  const cards = Object.entries(own).filter(([n]) => isCardBonus(n));

  // Not comparing: list this item's stat bonuses, then its cards.
  if (!compareTo) {
    const stats = Object.entries(own).filter(([n]) => !isCardBonus(n));
    if (stats.length === 0 && cards.length === 0)
      return <p className="text-sm text-amber-100/60">No bonuses.</p>;
    return (
      <>
        {stats.length > 0 && (
          <dl className="space-y-1.5 text-sm">
            {stats.map(([name, value]) => (
              <div key={name} className="flex items-baseline justify-between gap-3">
                <dt className="min-w-0 truncate text-amber-100/70">{name}</dt>
                <dd className="shrink-0 font-bold tabular-nums text-gold-light">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <CardsBlock cards={cards} />
      </>
    );
  }

  // Comparing: own stat bonuses first, then stats the equipped item has that this
  // lacks (shown as losses). Cards aren't diffed — just listed. 0 if missing.
  const theirs = compareTo.Bonuses ?? {};
  const names = [
    ...Object.keys(own).filter((n) => !isCardBonus(n)),
    ...Object.keys(theirs).filter((n) => !isCardBonus(n) && !(n in own)),
  ];

  return (
    <>
      {names.length > 0 && (
        <dl className="space-y-1.5 text-sm">
          {names.map((name) => {
            const mineRaw = own[name];
            const mine = parseBonusValue(mineRaw);
            const theirsParsed = parseBonusValue(theirs[name]);
            const percent = mine?.percent ?? theirsParsed?.percent ?? false;
            const diff = (mine?.value ?? 0) - (theirsParsed?.value ?? 0);
            return (
              <div key={name} className="flex items-baseline justify-between gap-3">
                <dt className="min-w-0 truncate text-amber-100/70">{name}</dt>
                <dd className="flex shrink-0 items-baseline gap-1 font-bold tabular-nums">
                  <span className={mineRaw ? "text-gold-light" : "text-amber-100/40"}>{mineRaw ?? "—"}</span>
                  {diff !== 0 && (
                    <span className={diff > 0 ? "text-green-300" : "text-red-300"}>
                      {diff > 0 ? "↑+" : "↓−"}
                      {Math.abs(diff)}
                      {percent ? "%" : ""}
                    </span>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      {names.length === 0 && cards.length === 0 && (
        <p className="text-sm text-amber-100/60">No bonuses.</p>
      )}
      <CardsBlock cards={cards} />
    </>
  );
}

function DetailsFace({ item }: { item: GearItem }) {
  const { SellingPrice, IsAuctionable, IsTradeable, ObtainedBy } = item;
  const row = "flex items-baseline justify-between gap-3";
  const label = "text-amber-100/70";
  const value = "shrink-0 font-semibold text-amber-50";
  return (
    <div className="space-y-1.5 text-sm">
      <div className={row}>
        <span className={label}>Sells for</span>
        <span className={value}>{SellingPrice?.HighestSell ?? SellingPrice?.LowestSell ?? "—"}</span>
      </div>
      <div className={row}>
        <span className={label}>Auctionable</span>
        <span className={value}>{yesNo(IsAuctionable)}</span>
      </div>
      <div className={row}>
        <span className={label}>Tradeable</span>
        <span className={value}>{yesNo(IsTradeable)}</span>
      </div>
      <div className="pt-1">
        <span className={label}>Obtained by</span>
        <ul className="mt-1 list-disc pl-5 text-amber-50 marker:text-gold">
          {ObtainedBy?.CrownShop && <li>Crown Shop: {ObtainedBy.CrownShop}</li>}
          {ObtainedBy?.QuestItem && <li>Quest: {ObtainedBy.QuestItem}</li>}
          {ObtainedBy?.Crafted && <li>Crafted: {ObtainedBy.Crafted}</li>}
          {ObtainedBy?.CardPack && <li>Card Pack: {ObtainedBy.CardPack}</li>}
          {ObtainedBy?.DroppedBy?.length ? <li>Dropped by: {ObtainedBy.DroppedBy.join(", ")}</li> : null}
          {!ObtainedBy ||
          (!ObtainedBy.CrownShop &&
            !ObtainedBy.QuestItem &&
            !ObtainedBy.Crafted &&
            !ObtainedBy.CardPack &&
            !ObtainedBy.DroppedBy?.length) ? (
            <li className="list-none text-amber-100/50">Unknown</li>
          ) : null}
        </ul>
      </div>
    </div>
  );
}

export default function GearCard({ item }: { item: GearItem }) {
  const [faceIndex, setFaceIndex] = useState(0);
  const { activeWizard, equip, unequip } = useWizards();
  const [compareMode] = useCompareMode();
  const equippedHere = activeWizard?.equipped?.[item.Type]?.id === item.id;
  const equippedInSlot = activeWizard?.equipped?.[item.Type] ?? null;
  // Compare to the item equipped in this slot — but not to itself.
  const compareTo = compareMode && equippedInSlot && !equippedHere ? equippedInSlot : null;
  // A wizard can only equip its own school's gear or "Any"-school gear.
  const wrongSchool =
    !!activeWizard && item.School !== "Any" && item.School !== activeWizard.school;

  const faces = [
    { label: "Bonuses", render: () => <BonusesFace item={item} compareTo={compareTo} /> },
    { label: "Details", render: () => <DetailsFace item={item} /> },
  ];

  const cycle = (delta: number) =>
    setFaceIndex((i) => (i + delta + faces.length) % faces.length);

  const face = faces[faceIndex];

  const arrow =
    "grid h-7 w-7 place-items-center rounded-full border border-gold/60 text-gold-light transition hover:bg-gold hover:text-ink";

  return (
    <article className="card-maroon glow-gold flex min-h-64 flex-col overflow-hidden rounded-2xl border border-gold/70 text-white">
      <header className="card-header flex items-center gap-3 border-b border-gold/60 px-3 py-2.5">
        <SchoolBadge school={item.School} />
        <div className="min-w-0 flex-1">
          <h2 className="font-display truncate text-[15px] leading-tight text-amber-50" title={item.Name}>
            {displayName(item.Name)}
          </h2>
          <p className="truncate text-xs capitalize text-amber-100/60">
            {item.Type} · Level {item.LevelRequirement}
            {item.School !== "Any" ? ` · ${item.School}` : ""}
          </p>
        </div>
        {!activeWizard ? (
          <span
            className="shrink-0 text-xs text-amber-100/40"
            title="Select a wizard in the drawer to equip"
          >
            —
          </span>
        ) : wrongSchool ? (
          <span
            className="shrink-0 rounded-full bg-ink-deep/70 px-2 py-1 text-xs text-amber-100/60"
            title={`${activeWizard.school} can't equip ${item.School} gear`}
          >
            {item.School} only
          </span>
        ) : (
          <button
            type="button"
            onClick={() => (equippedHere ? unequip(item.Type) : equip(item))}
            className={`shrink-0 rounded-full border border-gold px-3 py-1 text-xs font-semibold transition ${
              equippedHere ? "bg-gold text-ink" : "text-amber-50 hover:bg-gold hover:text-ink"
            }`}
          >
            {equippedHere ? "Equipped ✓" : "Equip"}
          </button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-3">{face.render()}</div>

      <footer className="flex items-center justify-between border-t border-gold/40 bg-ink-deep/40 px-3 py-2">
        <button type="button" onClick={() => cycle(-1)} aria-label="Previous info" className={arrow}>
          ←
        </button>
        <span className="text-[11px] font-semibold uppercase tracking-widest text-amber-100/70">
          {face.label} ({faceIndex + 1}/{faces.length})
        </span>
        <button type="button" onClick={() => cycle(1)} aria-label="Next info" className={arrow}>
          →
        </button>
      </footer>
    </article>
  );
}
