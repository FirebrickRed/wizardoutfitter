import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { SLOT_TO_COLLECTION } from "@/lib/gear/types";
import { BONUS_CATALOG } from "@/lib/gear/bonus-catalog";

/**
 * Claude-vision parsing of a Wizard101 gear tooltip screenshot.
 *
 * LOCAL-ONLY by design: this reads ANTHROPIC_API_KEY, which lives only in
 * .env.local and is never set in production. `isParseAvailable()` is false
 * without it, so the deployed site can't spend money or be abused. Server-only
 * (imports "server-only") + admin-gated at the route.
 *
 * Unlike Tesseract, Claude reads the stat *icons*, so it returns full stat
 * names (mapped to our canonical vocabulary), not just values.
 */

const MODEL = "claude-haiku-4-5";

// Haiku 4.5 pricing, USD per 1M tokens (from the claude-api skill, 2026-06).
const PRICING = { input: 1.0, output: 5.0, cacheWrite: 1.25, cacheRead: 0.1 };

// Rough up-front estimate shown in the UI before a run (~1.8k in + ~0.3k out).
export const ESTIMATED_COST_USD = 0.003;

export function isParseAvailable(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

const SLOTS = Object.keys(SLOT_TO_COLLECTION);
const SCHOOLS = ["Any", "Fire", "Ice", "Storm", "Life", "Death", "Myth", "Balance"];

export type ParsedGear = {
  name: string;
  level: number;
  school: string;
  type: string;
  bonuses: { stat: string; value: string }[];
  obtainedBy?: {
    droppedBy?: string[];
    crownShop?: string;
    questItem?: string;
    crafted?: string;
  };
  isTradeable?: boolean;
  isAuctionable?: boolean;
};

export type ParseResult = {
  parsed: ParsedGear;
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number };
  costUsd: number;
};

// Static instructions — kept first and marked cacheable so repeated parses in a
// session can reuse them (only engages above Haiku's ~4k-token cache minimum).
const SYSTEM = `You read a screenshot of a Wizard101 item and extract its data. The image is EITHER (a) the in-game item tooltip or (b) a Wizard101 Central wiki item page. Figure out which and extract whatever is present.

Fields:
- name: the item name exactly as shown, WITHOUT any trailing "(Level NNN+)" or "(Any Level)" suffix. On wiki pages it follows "Item:".
- level: the numeric level requirement ("Level Required: 10+" → 10). Use 0 for "Any Level" or none.
- school: the required school (read the school icon, or text like "Fire only"), or "Any".
- type: the gear slot if you can tell from the art/name/slot icon, otherwise "unknown".
- bonuses: every stat the item grants. Read the STAT ICON next to each value to name the stat — icons tell you whether it's damage, resistance, healing, a pip stat, etc. Map each to the closest canonical name below; keep the value exactly as shown ("+120", "+6%"). Spell cards (the wiki lists them under "Item Cards") should be a bonus named "<Card Name> Card".

Only on wiki pages (omit these for in-game tooltips, which don't show them):
- obtainedBy: droppedBy = list of mobs/bosses under "Dropped By"; crownShop, questItem, or crafted if the page states them.
- isTradeable / isAuctionable: true if the page lists "Tradeable" / "Auctionable"; false for "No Trade" / "No Auction" / "Not Tradeable". Omit if not stated.

Canonical stat names (use these spellings; school stats are "<School> <Stat>", e.g. "Fire Damage"):
${BONUS_CATALOG.join(", ")}

Call record_gear with what you find. If something is unreadable, omit it rather than guessing.`;

const TOOL: Anthropic.Tool = {
  name: "record_gear",
  description: "Record the parsed Wizard101 gear item.",
  input_schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      name: { type: "string", description: "Item name, no (Level X+) suffix." },
      level: { type: "integer", description: "Level requirement; 0 if any level." },
      school: { type: "string", enum: SCHOOLS },
      type: { type: "string", enum: [...SLOTS, "unknown"] },
      bonuses: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            stat: { type: "string", description: "Canonical stat name." },
            value: { type: "string", description: "Value as shown, e.g. +120 or +6%." },
          },
          required: ["stat", "value"],
        },
      },
      obtainedBy: {
        type: "object",
        additionalProperties: false,
        description: "Wiki pages only — how the item is obtained.",
        properties: {
          droppedBy: { type: "array", items: { type: "string" }, description: "Mobs/bosses that drop it." },
          crownShop: { type: "string" },
          questItem: { type: "string" },
          crafted: { type: "string", description: "Recipe or where it's crafted." },
        },
      },
      isTradeable: { type: "boolean", description: "Wiki pages only; omit if not stated." },
      isAuctionable: { type: "boolean", description: "Wiki pages only; omit if not stated." },
    },
    required: ["name", "level", "school", "type", "bonuses"],
  },
};

export async function parseGearImage(
  base64: string,
  mediaType: "image/png" | "image/jpeg" | "image/webp",
): Promise<ParseResult> {
  const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1024,
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    tools: [TOOL],
    tool_choice: { type: "tool", name: "record_gear" },
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: base64 } },
          { type: "text", text: "Parse this gear tooltip." },
        ],
      },
    ],
  });

  const toolUse = response.content.find((b) => b.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    throw new Error("Claude did not return structured gear data.");
  }
  const parsed = toolUse.input as ParsedGear;

  const u = response.usage;
  const tokens = {
    input: u.input_tokens ?? 0,
    output: u.output_tokens ?? 0,
    cacheRead: u.cache_read_input_tokens ?? 0,
    cacheWrite: u.cache_creation_input_tokens ?? 0,
  };
  const costUsd =
    (tokens.input * PRICING.input +
      tokens.output * PRICING.output +
      tokens.cacheRead * PRICING.cacheRead +
      tokens.cacheWrite * PRICING.cacheWrite) /
    1_000_000;

  return { parsed, tokens, costUsd };
}
