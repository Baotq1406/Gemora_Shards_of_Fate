import type { Element } from "../combat/elements.ts";
import type { Species } from "../pets/stats.ts";

export const DUMMY_TIERS = {
  straw: { name: "Rank I · Straw", def: 0 },
  reinforced: { name: "Rank II · Reinforced", def: 30 },
  armored: { name: "Rank III · Armored", def: 60 },
} as const;
export const SWITCH_COOLDOWN_TURNS = 3;
export type PracticeOptions = {
  pets: Array<Species | keyof typeof PRACTICE_PET_ALIASES>;
  targetElement?: Element;
  tier: keyof typeof DUMMY_TIERS;
  count: 1 | 2 | 3;
  hpPercent: 50 | 75 | 100;
  mana: 0 | 50 | 100;
  switchCooldown: boolean;
  sparring?: boolean;
};
export type PracticeMetrics = {
  damage: number;
  healing: number;
  shield: number;
  blocked: number;
  mana: number;
  casts: number;
  completedTurns: number;
  turnDamage: number;
  lastTurnDamage: number;
  equipment?: {
    damage: number;
    prevented: number;
    healing: number;
    shield: number;
    mana: number;
  };
};
/** Read old saved forms while allowing more than one pet of the same element. */
const PRACTICE_PET_ALIASES = {
  normal: "gem",
  fire: "emberhorn",
  water: "coralfin",
  nature: "leafwing",
} as const;
export const practiceSpecies = (
  pet: PracticeOptions["pets"][number],
): Species =>
  (PRACTICE_PET_ALIASES as Partial<Record<string, Species>>)[pet] ??
  (pet as Species);

export const DEFAULT_PRACTICE: PracticeOptions = {
  pets: ["emberhorn", "coralfin", "leafwing"],
  tier: "straw",
  count: 1,
  hpPercent: 75,
  mana: 50,
  switchCooldown: true,
};
