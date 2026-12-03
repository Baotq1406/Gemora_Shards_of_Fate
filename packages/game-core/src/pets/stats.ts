import type { Hero } from "../battle/types.ts";

export const SPECIES = {
  gem: {
    name: "Gem",
    element: "normal",
    maxHp: 1000,
    atk: 115,
    skillType: "damage",
  },
  emberhorn: {
    name: "Emberhorn",
    element: "fire",
    maxHp: 1000,
    atk: 130,
    skillType: "damage",
  },
  coralfin: {
    name: "Coralfin",
    element: "water",
    maxHp: 800,
    atk: 100,
    skillType: "heal",
  },
  leafwing: {
    name: "Leafwing",
    element: "nature",
    maxHp: 1200,
    atk: 95,
    skillType: "shield",
  },
} as const;
export type Species = keyof typeof SPECIES;
export type CombatStats = {
  atk: number;
  maxHp: number;
  speed: number;
  critRateBp: number;
  critDamageBp: number;
  dodgeRateBp: number;
};
export type EquipmentBonus = {
  atkFlat: number;
  hpFlat: number;
  speedFlat: number;
  critRateBp: number;
  critDamageBp: number;
  dodgeRateBp: number;
};
/** Always scale the definition, never the already-rounded bonus from the prior level. */
export function enhancedBonus(base: EquipmentBonus, level: number): EquipmentBonus {
  const scaled = { ...base };
  for (const stat of Object.keys(base) as (keyof EquipmentBonus)[]) {
    scaled[stat] = Math.round(base[stat] * (10 + level) / 10);
  }
  return scaled;
}
export function combatStats(
  species: Species,
  gear: EquipmentBonus[] = [],
): CombatStats {
  const speed = { gem: 100, emberhorn: 104, coralfin: 97, leafwing: 90 };
  const stats = {
    atk: SPECIES[species].atk as number,
    maxHp: SPECIES[species].maxHp as number,
    speed: speed[species],
    critRateBp: 500,
    critDamageBp: 15000,
    dodgeRateBp: 0,
  };
  for (const item of gear) {
    stats.atk += item.atkFlat;
    stats.maxHp += item.hpFlat;
    stats.speed += item.speedFlat;
    stats.critRateBp += item.critRateBp;
    stats.critDamageBp += item.critDamageBp;
    stats.dodgeRateBp += item.dodgeRateBp;
  }
  stats.critRateBp = Math.min(10000, stats.critRateBp);
  stats.dodgeRateBp = Math.min(10000, stats.dodgeRateBp);
  return stats;
}
export type TeamBuild = Partial<Record<Species, CombatStats>>;
export function createHero(species: Species): Hero {
  const { name, element, maxHp, atk } = SPECIES[species];
  return {
    ...combatStats(species),
    species,
    name,
    element,
    hp: maxHp,
    maxHp,
    atk,
    guard: 0,
    mana: 18,
    usedSkill: false,
  };
}
