import Image from "next/image";
import { notFound } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";
import { schoolIcon } from "@/lib/gear/types";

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

export default async function LoadoutsTabPage({ params }: { params: Promise<{ tab: string }> }) {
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

  const { data } = await getSupabase()
    .from("loadout")
    .select("id, title, author, school, level, items, note")
    .eq("status", "approved")
    .eq("kind", tab)
    .order("created_at", { ascending: false });
  const loadouts = (data ?? []) as LoadoutRow[];

  if (loadouts.length === 0) {
    return (
      <div className="px-4 py-6">
        <p className="text-stone-700">
          No {tab} loadouts yet — publish one from a wizard in the drawer.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 px-4 py-6 sm:grid-cols-2 lg:grid-cols-3">
      {loadouts.map((l) => (
        <article
          key={l.id}
          className="overflow-hidden rounded-lg border-2 border-[#b4821b] bg-[#7a2323] text-white shadow-md"
        >
          <header className="flex items-center gap-3 border-b-2 border-[#b4821b] bg-[#3c0000] px-3 py-2">
            <Image src={schoolIcon(l.school)} alt={l.school} width={32} height={32} className="h-8 w-8 shrink-0" />
            <div className="min-w-0">
              <h2 className="truncate text-base leading-tight" title={l.title}>
                {l.title}
              </h2>
              <p className="text-xs text-stone-100">
                {l.school} · Lvl {l.level}
                {l.author ? ` · by ${l.author}` : ""}
              </p>
            </div>
          </header>
          <div className="px-3 py-2 text-sm">
            <ul className="space-y-0.5">
              {Object.entries(l.items ?? {}).map(([slot, it]) => (
                <li key={slot} className="flex justify-between gap-2">
                  <span className="capitalize text-stone-300">{slot}</span>
                  <span className="min-w-0 truncate font-semibold">{it.name ?? "—"}</span>
                </li>
              ))}
            </ul>
            {l.note && <p className="mt-2 text-xs text-stone-200">{l.note}</p>}
          </div>
        </article>
      ))}
    </div>
  );
}
