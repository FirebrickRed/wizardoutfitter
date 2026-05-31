import type { GearItem } from "@/lib/gear/types";

/** A player's wizard — used to gear up. Stored client-side (localStorage) for now. */
export const WIZARD_SCHOOLS = [
  "Fire",
  "Ice",
  "Storm",
  "Life",
  "Death",
  "Myth",
  "Balance",
] as const;

export type WizardSchool = (typeof WIZARD_SCHOOLS)[number];
export type WizardGender = "male" | "female";

/** A saved snapshot of an equipped setup, so the player can experiment and swap back. */
export type WizardBuild = {
  id: string;
  name: string;
  equipped: Record<string, GearItem>;
};

export type Wizard = {
  id: string;
  name: string;
  school: WizardSchool | string;
  level: number;
  /** Optional — some W101 items differ in appearance by gender (a stretch goal). */
  gender?: WizardGender;
  /** Equipped gear keyed by slot (the item's Type slug, e.g. "hats"). */
  equipped?: Record<string, GearItem>;
  /** Saved equipped snapshots for experimenting. */
  builds?: WizardBuild[];
};
