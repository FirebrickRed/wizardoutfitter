import { ImageResponse } from "next/og";
import { getSupabase } from "@/lib/supabase/server";
import { displayName, schoolIcon, type GearItem } from "@/lib/gear/types";
import { summarizeLoadout } from "@/lib/wizards/loadout-stats";

// Generated link-unfurl preview image for a shared loadout (/share?b=…),
// styled after the ShareLinkMock: branding + crest + level, equipped gear,
// and loadout stats on maroon-and-gold.
export const runtime = "nodejs";
export const contentType = "image/png";

const SIZE = { width: 1200, height: 630 };
const GOLD = "#d8a32a";
const GOLD_LT = "#f0c060";
const CREAM = "#f3ead3";
const MAROON = "#4a1414";
const MAROON_DK = "#360e0e";

const SLOT_LABEL: Record<string, string> = {
  hats: "HAT",
  robes: "ROBE",
  boots: "BOOTS",
  wands: "WAND",
  athames: "ATHAME",
  amulets: "AMULET",
  rings: "RING",
  decks: "DECK",
  pets: "PET",
  mounts: "MOUNT",
};
const SLOT_ORDER = Object.keys(SLOT_LABEL);

type Build = { n?: string; s?: string; l?: number; i?: Record<string, number> };

function decodeBuild(b: string | null): Build | null {
  if (!b) return null;
  try {
    const json = Buffer.from(b.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    const obj = JSON.parse(json);
    return obj && typeof obj === "object" ? (obj as Build) : null;
  } catch {
    return null;
  }
}

async function loadFont(url: string): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(url);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  const build = decodeBuild(new URL(request.url).searchParams.get("b"));
  const font = await loadFont(
    "https://cdn.jsdelivr.net/gh/google/fonts@main/apache/luckiestguy/LuckiestGuy-Regular.ttf",
  );
  const opts = {
    ...SIZE,
    fonts: font ? [{ name: "Luckiest Guy", data: font, style: "normal" as const, weight: 400 as const }] : undefined,
  };

  if (!build?.i || Object.keys(build.i).length === 0) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: MAROON,
            color: GOLD_LT,
            fontSize: 64,
            fontFamily: "Luckiest Guy",
          }}
        >
          WIZARD OUTFITTER
        </div>
      ),
      opts,
    );
  }

  const supabase = getSupabase();
  const ids = Object.values(build.i).map(Number).filter((n) => Number.isFinite(n));
  const { data } = await supabase.from("gear").select("id, name, type, bonuses").in("id", ids);
  const byId = new Map((data ?? []).map((r) => [r.id, r]));

  const equipped: Record<string, GearItem> = {};
  for (const [slot, id] of Object.entries(build.i)) {
    const r = byId.get(Number(id));
    if (r) {
      equipped[slot] = {
        id: String(r.id),
        Name: r.name,
        Type: r.type,
        School: "Any" as GearItem["School"],
        LevelRequirement: 0,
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

  const gearRows = SLOT_ORDER.filter((s) => equipped[s]).map((s) => ({
    label: SLOT_LABEL[s],
    name: displayName(equipped[s].Name),
  }));

  const { primary, gear, cards } = summarizeLoadout(equipped, base);
  // Headline stats first, then the rest of the gear bonuses. Capped so a huge
  // loadout can't overflow the fixed-height image; cards render separately below.
  const statRows = [...primary, ...gear]
    .slice(0, 13)
    .map((s) => ({ label: s.label.toUpperCase(), value: s.value }));
  const cardRows = cards.slice(0, 5).map((c) => c.label.toUpperCase());

  const panel = {
    display: "flex" as const,
    flexDirection: "column" as const,
    flex: 1,
    border: `3px solid ${GOLD}`,
    borderRadius: 12,
    background: MAROON_DK,
    padding: "16px 18px",
  };
  const panelHeader = {
    display: "flex" as const,
    justifyContent: "center" as const,
    fontSize: 24,
    color: GOLD_LT,
    marginBottom: 12,
    letterSpacing: 1,
  };

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: 22,
          background: MAROON_DK,
          fontFamily: "Luckiest Guy",
        }}
      >
        <div
          style={{
            display: "flex",
            flex: 1,
            gap: 18,
            padding: 22,
            border: `7px solid ${GOLD}`,
            borderRadius: 20,
            background: MAROON,
          }}
        >
          {/* Branding */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 300 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", fontSize: 40, color: GOLD_LT, lineHeight: 1.05 }}>
              <div style={{ display: "flex" }}>WIZARD</div>
              <div style={{ display: "flex" }}>OUTFITTER</div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`${origin}${schoolIcon(build.s ?? "Any")}`}
              width={132}
              height={132}
              alt=""
              style={{ margin: "26px 0", borderRadius: 9999, border: `5px solid ${GOLD}`, background: MAROON_DK }}
            />
            <div style={{ display: "flex", fontSize: 34, color: CREAM, textAlign: "center" }}>
              {(build.s ?? "Any").toUpperCase()} LOADOUT
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 14,
                padding: "8px 22px",
                border: `3px solid ${GOLD}`,
                borderRadius: 10,
                fontSize: 28,
                color: GOLD_LT,
              }}
            >
              LEVEL {build.l ?? "?"}
            </div>
          </div>

          {/* Equipped gear */}
          <div style={panel}>
            <div style={panelHeader}>EQUIPPED GEAR</div>
            {gearRows.length === 0 ? (
              <div style={{ display: "flex", color: CREAM, fontSize: 18 }}>No items.</div>
            ) : (
              gearRows.map((g, i) => (
                <div key={i} style={{ display: "flex", alignItems: "baseline", marginBottom: 9 }}>
                  <div style={{ display: "flex", width: 96, color: GOLD_LT, fontSize: 18 }}>{g.label}</div>
                  <div style={{ flex: 1, color: CREAM, fontSize: 19, lineHeight: 1.15 }}>{g.name}</div>
                </div>
              ))
            )}
          </div>

          {/* Loadout stats */}
          <div style={panel}>
            <div style={panelHeader}>LOADOUT STATS</div>
            {statRows.length === 0 && cardRows.length === 0 ? (
              <div style={{ display: "flex", color: CREAM, fontSize: 18 }}>No stats.</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column" }}>
                {statRows.map((s, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
                    <div style={{ display: "flex", color: CREAM, fontSize: 17, overflow: "hidden", whiteSpace: "nowrap" }}>{s.label}</div>
                    <div style={{ display: "flex", color: GOLD_LT, fontSize: 19 }}>{s.value}</div>
                  </div>
                ))}
                {cardRows.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    <div style={{ display: "flex", color: GOLD, fontSize: 14, marginTop: 6, marginBottom: 4, letterSpacing: 1 }}>
                      ITEM CARDS
                    </div>
                    {cardRows.map((c, i) => (
                      <div key={`c${i}`} style={{ display: "flex", color: CREAM, fontSize: 15, overflow: "hidden", whiteSpace: "nowrap", marginBottom: 4 }}>
                        {c}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    opts,
  );
}
