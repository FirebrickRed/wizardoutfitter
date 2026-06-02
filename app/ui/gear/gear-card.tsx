"use client";

import { useState } from "react";
import Image from "next/image";
// Import pure helpers/types directly from `types` (not the `@/lib/gear` barrel):
// the barrel re-exports the Firestore repository, which would pull the
// server-only Admin SDK into this Client Component's bundle.
import { schoolIcon, type GearItem } from "@/lib/gear/types";
import { useWizards } from "@/lib/wizards/use-wizards";
import { useCompareMode } from "@/lib/ui/use-compare-mode";
import { parseBonusValue } from "@/lib/wizards/stats";

/**
 * A single gear item rendered as a card.
 *
 * Header: name + level, with the school symbol. Body shows one "face" at a
 * time; the footer arrows cycle through faces (bonuses, then sale/obtain
 * details). Interactivity is why this is a Client Component — the data fetching
 * stays on the server.
 */

function yesNo(value: boolean | undefined): string {
  return value ? "Yes" : "No";
}

function BonusesFace({ item, compareTo }: { item: GearItem; compareTo?: GearItem | null }) {
  const own = item.Bonuses ?? {};

  // Not comparing: just list this item's bonuses.
  if (!compareTo) {
    const entries = Object.entries(own);
    if (entries.length === 0) return <p className="text-sm text-stone-300">No bonuses.</p>;
    return (
      <dl className="space-y-1 text-sm">
        {entries.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-2">
            <dt className="text-stone-300">{name}</dt>
            <dd className="font-semibold text-white">{value}</dd>
          </div>
        ))}
      </dl>
    );
  }

  // Comparing: own bonuses first, then stats the equipped item has that this lacks
  // (shown as losses). A missing value on either side counts as 0.
  const theirs = compareTo.Bonuses ?? {};
  const names = [...Object.keys(own), ...Object.keys(theirs).filter((n) => !(n in own))];
  if (names.length === 0) return <p className="text-sm text-stone-300">No bonuses.</p>;

  return (
    <dl className="space-y-1 text-sm">
      {names.map((name) => {
        const mineRaw = own[name];
        const mine = parseBonusValue(mineRaw);
        const theirsParsed = parseBonusValue(theirs[name]);
        const percent = mine?.percent ?? theirsParsed?.percent ?? false;
        const diff = (mine?.value ?? 0) - (theirsParsed?.value ?? 0);
        return (
          <div key={name} className="flex justify-between gap-2">
            <dt className="text-stone-300">{name}</dt>
            <dd className="flex items-center gap-1 font-semibold text-white">
              <span className={mineRaw ? "" : "text-stone-500"}>{mineRaw ?? "—"}</span>
              {diff !== 0 && (
                <span className={diff > 0 ? "text-green-300" : "text-red-300"}>
                  {diff > 0 ? "↑ +" : "↓ −"}
                  {Math.abs(diff)}
                  {percent ? "%" : ""}
                </span>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function DetailsFace({ item }: { item: GearItem }) {
  const { SellingPrice, IsAuctionable, IsTradeable, ObtainedBy } = item;
  return (
    <div className="space-y-2 text-sm">
      <div className="flex justify-between gap-2">
        <span className="text-stone-300">Sells for</span>
        <span className="font-semibold text-white">
          {SellingPrice?.HighestSell ?? SellingPrice?.LowestSell ?? "—"}
        </span>
      </div>
      <div className="flex justify-between gap-2">
        <span className="text-stone-300">Auctionable</span>
        <span className="font-semibold text-white">{yesNo(IsAuctionable)}</span>
      </div>
      <div className="flex justify-between gap-2">
        <span className="text-stone-300">Tradeable</span>
        <span className="font-semibold text-white">{yesNo(IsTradeable)}</span>
      </div>
      <div>
        <span className="text-stone-300">Obtained by</span>
        <ul className="mt-1 list-disc pl-5 text-white">
          {ObtainedBy?.CrownShop && <li>Crown Shop: {ObtainedBy.CrownShop}</li>}
          {ObtainedBy?.QuestItem && <li>Quest: {ObtainedBy.QuestItem}</li>}
          {ObtainedBy?.DroppedBy?.length ? (
            <li>Dropped by: {ObtainedBy.DroppedBy.join(", ")}</li>
          ) : null}
          {!ObtainedBy ||
          (!ObtainedBy.CrownShop &&
            !ObtainedBy.QuestItem &&
            !ObtainedBy.DroppedBy?.length) ? (
            <li className="list-none text-stone-300">Unknown</li>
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

  return (
    <article className="flex min-h-64 flex-col overflow-hidden rounded-lg border-2 border-[#b4821b] bg-[#7a2323] text-white shadow-md">
      <header className="flex items-center gap-3 border-b-2 border-[#b4821b] bg-[#3c0000] px-3 py-2">
        <Image
          src={schoolIcon(item.School)}
          alt={`${item.School} school`}
          width={32}
          height={32}
          className="h-8 w-8 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base leading-tight" title={item.Name}>
            {item.Name}
          </h2>
          <p className="text-xs text-stone-100">Level {item.LevelRequirement}</p>
        </div>
        {!activeWizard ? (
          <span
            className="shrink-0 text-xs text-stone-400"
            title="Select a wizard in the drawer to equip"
          >
            —
          </span>
        ) : wrongSchool ? (
          <span
            className="shrink-0 text-xs text-stone-300"
            title={`${activeWizard.school} can't equip ${item.School} gear`}
          >
            {item.School} only
          </span>
        ) : (
          <button
            type="button"
            onClick={() => (equippedHere ? unequip(item.Type) : equip(item))}
            className={`shrink-0 rounded border border-[#b4821b] px-2 py-1 text-xs ${
              equippedHere ? "bg-[#b4821b] text-black" : "hover:bg-[#7a2323]"
            }`}
          >
            {equippedHere ? "Equipped ✓" : "Equip"}
          </button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto px-3 py-2">{face.render()}</div>

      <footer className="flex items-center justify-between border-t border-[#b4821b] bg-[#7a2323] px-3 py-2">
        <button
          type="button"
          onClick={() => cycle(-1)}
          aria-label="Previous info"
          className="rounded px-2 py-1 hover:bg-[#3c0000]"
        >
          ←
        </button>
        <span className="text-xs uppercase tracking-wide text-stone-200">
          {face.label} ({faceIndex + 1}/{faces.length})
        </span>
        <button
          type="button"
          onClick={() => cycle(1)}
          aria-label="Next info"
          className="rounded px-2 py-1 hover:bg-[#3c0000]"
        >
          →
        </button>
      </footer>
    </article>
  );
}
