import type { Hero } from "../battle/types.ts";
import type { EquipmentEffect } from "../equipment/catalog.ts";

import {
  petCatalog,
  SPECIES,
  type PetSpecies,
  type Species,
} from "./catalog.ts";
import { applyPetLevel } from "./growth.ts";

export { SPECIES, type Species } from "./catalog.ts";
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
export function enhancedBonus(
  base: EquipmentBonus,
  level: number,
): EquipmentBonus {
  const scaled = { ...base };
  for (const stat of Object.keys(base) as (keyof EquipmentBonus)[]) {
    scaled[stat] = Math.round((base[stat] * (10 + level)) / 10);
  }
  return scaled;
}
export function combatStats(
  species: PetSpecies,
  gear: readonly EquipmentBonus[] = [],
  level = 1,
): CombatStats {
  const pet = petCatalog[species];
  const stats = applyPetLevel(
    {
      atk: pet.atk,
      maxHp: pet.maxHp,
      speed: pet.speed,
      critRateBp: pet.critRateBp ?? 500,
      critDamageBp: pet.critDamageBp ?? 15000,
      dodgeRateBp: 0,
    },
    pet.growth,
    level,
  );
  for (const item of gear) {
    stats.atk += item.atkFlat;
    stats.maxHp += item.hpFlat;
    stats.speed += item.speedFlat;
    stats.critRateBp += item.critRateBp;
    stats.critDamageBp += item.critDamageBp;
    stats.dodgeRateBp += item.dodgeRateBp;
  }
  // Use the same tenth for equivalent builds when PvE compares initiative.
  stats.speed = Math.round(stats.speed * 10) / 10;
  stats.critRateBp = Math.min(10000, stats.critRateBp);
  stats.dodgeRateBp = Math.min(10000, stats.dodgeRateBp);
  return stats;
}
export type PetBuild = CombatStats & { equipmentSet?: EquipmentEffect };
export type TeamBuild = Partial<Record<Species, PetBuild>>;
export function createHero(species: Species): Hero {
  const { name, element } = SPECIES[species];
  const stats = combatStats(species);
  return {
    ...stats,
    species,
    name,
    element,
    hp: stats.maxHp,
    guard: 0,
    mana: 18,
    usedSkill: false,
  };
}
