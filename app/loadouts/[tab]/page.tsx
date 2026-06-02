import Image from "next/image";
import { notFound } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import { schoolIcon, displayName } from "@/lib/gear/types";
import LoadoutFilters from "@/app/ui/loadouts/loadout-filters";

const TABS = ["stats", "style", "saved", "mine"];

type LoadoutRow = {
  id: number;
  title: string;
  author: string | null;
  school: string;
  level: number;
  items: Record<string, { name?: string; school?: string }> | null;
  note: string | null;
};

type Params = Promise<{ tab: string }>;
type Search = Promise<{ [key: string]: string | string[] | undefined }>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function LoadoutsTabPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Search;
}) {
  const { tab } = await params;
  if (!TABS.includes(tab)) notFound();

  // Saved/Mine are personal (localStorage) — coming with that work.
  if (tab === "saved" || tab === "mine") {
    return (
      <div className="px-4 py-6">
        <p className="text-stone-700">
          {tab === "saved" ? "Saved loadouts" : "Your loadouts"} are coming soon.
        </p>
      </div>
    );
  }

  const sp = await searchParams;
  const q = one(sp.q)?.trim();
  const school = one(sp.school);
  const lvlMin = Number(one(sp.lvlMin));
  const lvlMax = Number(one(sp.lvlMax));

  let query = getSupabase()
    .from("loadout")
    .select("id, title, author, school, level, items, note")
    .eq("status", "approved")
    .eq("kind", tab);
  if (school) query = query.eq("school", school);
  if (one(sp.lvlMin) && Number.isFinite(lvlMin)) query = query.gte("level", lvlMin);
  if (one(sp.lvlMax) && Number.isFinite(lvlMax)) query = query.lte("level", lvlMax);
  if (q) query = query.ilike("title", `%${q}%`);

  const { data } = await query.order("created_at", { ascending: false });
  const loadouts = (data ?? []) as LoadoutRow[];

  return (
    <div className="px-4 py-6">
      <LoadoutFilters />

      {loadouts.length === 0 ? (
        <p className="text-stone-700">No matching {tab} loadouts.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {loadouts.map((l) => (
            <article
              key={l.id}
              className="card-maroon glow-gold overflow-hidden rounded-2xl border border-gold/70 text-white"
            >
              <header className="card-header flex items-center gap-3 border-b border-gold/60 px-3 py-2.5">
                <Image
                  src={schoolIcon(l.school)}
                  alt={l.school}
                  width={36}
                  height={36}
                  className="h-9 w-9 shrink-0 rounded-full bg-ink-deep ring-2 ring-gold/80"
                />
                <div className="min-w-0">
                  <h2 className="font-display truncate text-[15px] leading-tight text-amber-50" title={l.title}>
                    {l.title}
                  </h2>
                  <p className="truncate text-xs text-amber-100/60">
                    {l.school} · Level {l.level}
                    {l.author ? ` · by ${l.author}` : ""}
                  </p>
                </div>
              </header>
              <div className="px-4 py-3 text-sm">
                <ul className="space-y-1">
                  {Object.entries(l.items ?? {}).map(([slot, it]) => (
                    <li key={slot} className="flex items-baseline justify-between gap-3">
                      <span className="capitalize text-amber-100/70">{slot}</span>
                      <span className="min-w-0 truncate font-semibold text-amber-50">{it.name ? displayName(it.name) : "—"}</span>
                    </li>
                  ))}
                </ul>
                {l.note && <p className="mt-2 text-xs text-amber-100/60">{l.note}</p>}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
