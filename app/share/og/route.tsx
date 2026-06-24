import { ImageResponse } from "next/og";
import { getSupabase } from "@/lib/supabase/server";
import { displayName, type GearItem } from "@/lib/gear/types";
import { sumEquippedBonuses } from "@/lib/wizards/stats";

// Generated link-unfurl preview image for a shared loadout (/share?b=…).
export const runtime = "nodejs";
export const contentType = "image/png";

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

const SIZE = { width: 1200, height: 630 };
const GOLD = "#f0c060";

export async function GET(request: Request) {
  const build = decodeBuild(new URL(request.url).searchParams.get("b"));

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
            background: "#2a0606",
            color: "#fffbeb",
            fontSize: 64,
          }}
        >
          Wizard Outfitter
        </div>
      ),
      SIZE,
    );
  }

  const ids = Object.values(build.i).map(Number).filter((n) => Number.isFinite(n));
  const { data } = await getSupabase().from("gear").select("id, name, type, bonuses").in("id", ids);
  const byId = new Map((data ?? []).map((r) => [r.id, r]));

  const equipped: Record<string, GearItem> = {};
  const itemNames: string[] = [];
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
      itemNames.push(displayName(r.name));
    }
  }
  const stats = sumEquippedBonuses(equipped).slice(0, 7);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#2a0606",
          color: "#fffbeb",
          padding: 56,
          border: `10px solid ${GOLD}`,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", marginBottom: 28 }}>
          <div style={{ display: "flex", fontSize: 60, fontWeight: 700 }}>{build.n || "Wizard loadout"}</div>
          <div style={{ display: "flex", fontSize: 30, color: GOLD }}>
            {build.s ?? "Any"} · Level {build.l ?? "?"}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "row", flex: 1, gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ display: "flex", fontSize: 24, color: GOLD, marginBottom: 10 }}>GEAR</div>
            {itemNames.slice(0, 9).map((n, i) => (
              <div key={i} style={{ display: "flex", fontSize: 28, marginBottom: 6 }}>
                {n}
              </div>
            ))}
          </div>

          <div style={{ display: "flex", flexDirection: "column", width: 440 }}>
            <div style={{ display: "flex", fontSize: 24, color: GOLD, marginBottom: 10 }}>STATS</div>
            {stats.map((t, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 26, marginBottom: 6 }}>
                <div style={{ display: "flex" }}>{t.name}</div>
                <div style={{ display: "flex", color: GOLD }}>
                  +{t.value}
                  {t.percent ? "%" : ""}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", fontSize: 24, color: "#bb9f7a", marginTop: 20 }}>Wizard Outfitter</div>
      </div>
    ),
    SIZE,
  );
}
