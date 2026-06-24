import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase/server";
import { schoolIcon, displayName, type GearItem } from "@/lib/gear/types";
import { sumEquippedBonuses, sumEquippedBySlug, statSlug } from "@/lib/wizards/stats";

/**
 * Read-only shared loadout. The link carries the build (?b=base64url JSON of
 * {n:name, s:school, l:level, i:{slot:gearId}}); we fetch each item's current
 * stats here, so a shared link always reflects up-to-date gear. No DB row, no
 * moderation — distinct from the community-published loadouts.
 */

type Search = Promise<{ b?: string }>;
type Build = { n?: string; s?: string; l?: number; i?: Record<string, number> };

// Stats shown as base + gear (the rest fall under "From gear").
const BASE_SLUGS = new Set(["health", "mana", "energy", "pip_conversion", "pip_chance", "power_pip_chance"]);

function decodeBuild(b?: string): Build | null {
  if (!b) return null;
  try {
    const json = Buffer.from(b.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    const obj = JSON.parse(json);
    return obj && typeof obj === "object" ? (obj as Build) : null;
  } catch {
    return null;
  }
}

// Link-unfurl preview: title + a description listing the gear, plus a generated
// preview image (/share/og). This is what shows when the link is pasted into
// Discord/iMessage/Twitter/etc. before anyone clicks it.
export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
  const { b } = await searchParams;
  const build = decodeBuild(b);
  if (!build?.i || Object.keys(build.i).length === 0) {
    return { title: "Shared loadout · Wizard Outfitter" };
  }
  const ids = Object.values(build.i).map(Number).filter((n) => Number.isFinite(n));
  const { data } = await getSupabase().from("gear").select("id, name").in("id", ids);
  const names = (data ?? []).map((r) => displayName(r.name));
  const title = `${build.n || "Wizard loadout"} — ${build.s ?? "Any"} Lvl ${build.l ?? "?"}`;
  const description = names.length
    ? `${names.length} items · ${names.join(", ")}`
    : "A Wizard101 loadout shared from Wizard Outfitter";
  const image = `/share/og?b=${encodeURIComponent(b ?? "")}`;
  return {
    title,
    description,
    openGraph: { title, description, type: "website", images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function SharePage({ searchParams }: { searchParams: Search }) {
  const build = decodeBuild((await searchParams).b);

  if (!build?.i || Object.keys(build.i).length === 0) {
    return (
      <div className="px-4 py-12 text-center">
        <h1 className="font-display text-2xl text-ink">Shared loadout</h1>
        <p className="mt-2 text-bark-dark">This share link is empty or invalid.</p>
        <Link
          href="/loadouts/stats"
          className="mt-4 inline-block rounded-lg border border-gold/70 bg-rust px-5 py-2 font-display tracking-wide text-white"
        >
          Browse loadouts
        </Link>
      </div>
    );
  }

  const supabase = getSupabase();
  const ids = Object.values(build.i).map(Number).filter((n) => Number.isFinite(n));
  const { data } = await supabase
    .from("gear")
    .select("id, name, type, school, level, bonuses")
    .in("id", ids);
  const byId = new Map((data ?? []).map((r) => [r.id, r]));

  const equipped: Record<string, GearItem> = {};
  for (const [slot, id] of Object.entries(build.i)) {
    const r = byId.get(Number(id));
    if (r) {
      equipped[slot] = {
        id: String(r.id),
        Name: r.name,
        Type: r.type,
        School: r.school as GearItem["School"],
        LevelRequirement: r.level,
        Bonuses: (r.bonuses as Record<string, string>) ?? {},
      } as GearItem;
    }
  }

  let base: Record<string, number> | null = null;
  if (build.s && Number.isInteger(build.l)) {
    const { data: bs } = await supabase
      .from("base_stats")
      .select("*")
      .eq("school", build.s)
      .eq("level", build.l)
      .maybeSingle();
    base = (bs as Record<string, number> | null) ?? null;
  }

  const gearBySlug = sumEquippedBySlug(equipped);
  const gearOther = sumEquippedBonuses(equipped).filter((t) => !BASE_SLUGS.has(statSlug(t.name)));
  const slots = Object.keys(equipped);

  const statLine = (label: string, slug: string, baseVal: number) => {
    const gear = gearBySlug[slug] ?? 0;
    return (
      <li key={slug} className="flex justify-between gap-2">
        <span className="text-amber-100/70">{label}</span>
        <span className="font-semibold text-amber-50">
          {baseVal + gear}
          {gear ? <span className="font-normal text-amber-100/50"> ({baseVal}+{gear})</span> : null}
        </span>
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <header className="mb-4 flex items-center gap-3">
        <Image
          src={schoolIcon(build.s ?? "Any")}
          alt={build.s ?? "school"}
          width={44}
          height={44}
          className="h-11 w-11 shrink-0 rounded-full bg-ink-deep ring-2 ring-gold/80"
        />
        <div>
          <h1 className="font-display text-3xl text-ink">{build.n || "Shared loadout"}</h1>
          <p className="text-sm text-bark-dark">
            {build.s ?? "Any"} · Level {build.l ?? "—"}
          </p>
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
        {/* Gear list */}
        <section className="card-maroon glow-gold rounded-2xl border border-gold/70 p-4 text-white">
          <h2 className="font-display mb-3 text-amber-50">Gear</h2>
          {slots.length === 0 ? (
            <p className="text-amber-100/60">None of these items are in the database anymore.</p>
          ) : (
            <ul className="space-y-3">
              {slots.map((slot) => {
                const it = equipped[slot];
                const bonuses = Object.entries(it.Bonuses ?? {});
                return (
                  <li key={slot} className="border-b border-gold/20 pb-2 last:border-0 last:pb-0">
                    <p className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold text-amber-50">{displayName(it.Name)}</span>
                      <span className="text-xs capitalize text-amber-100/60">{slot}</span>
                    </p>
                    {bonuses.length > 0 && (
                      <dl className="mt-1 grid grid-cols-1 gap-x-6 text-xs sm:grid-cols-2">
                        {bonuses.map(([k, v]) => (
                          <div key={k} className="flex items-baseline justify-between gap-2">
                            <dt className="min-w-0 truncate text-amber-100/60">{k}</dt>
                            <dd className="shrink-0 font-semibold tabular-nums text-gold-light">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Stat block */}
        <section className="card-header glow-gold h-fit rounded-2xl border border-gold/60 p-4 text-white">
          <h2 className="font-display mb-3 text-amber-50">Stats</h2>
          {base ? (
            <ul className="space-y-1 text-sm">
              {statLine("Health", "health", base.health ?? 0)}
              {statLine("Mana", "mana", base.mana ?? 0)}
              {statLine("Energy", "energy", base.energy ?? 0)}
              {statLine("Pip Conversion", "pip_conversion", base.pip_conversion ?? 0)}
              {statLine("Power Pip Chance", "power_pip_chance", base.pip_chance ?? 0)}
            </ul>
          ) : (
            <p className="text-xs text-amber-100/50">
              No base stats for {build.s ?? "?"} Lvl {build.l ?? "?"}.
            </p>
          )}

          <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-amber-100/70">From gear</p>
          {gearOther.length === 0 ? (
            <p className="text-sm text-amber-100/50">—</p>
          ) : (
            <ul className="mt-1 space-y-0.5 text-sm">
              {gearOther.map((t) => (
                <li key={t.name} className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-amber-100/70">{t.name}</span>
                  <span className="shrink-0 font-semibold tabular-nums text-gold-light">
                    +{t.value}
                    {t.percent ? "%" : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="mt-5 text-center text-xs text-bark-dark">
        Shared from Wizard Outfitter ·{" "}
        <Link href="/backpack/hats" className="underline">
          build your own
        </Link>
      </p>
    </div>
  );
}
