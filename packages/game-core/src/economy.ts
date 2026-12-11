import { shrineEquipment } from "./equipment/shrine.ts";
import { equipmentDefinition } from "./equipment/catalog.ts";

/** Item identity and amounts shared by the server and the signed-out calendar preview. */
export const eggItemCode = "RAINBOW_GACHA_EGG";
export const summonTicketCode = "PRISM_SUMMON_TICKET";
export type SummonPayment = "eggs" | "tickets";
export const eggsPerSummon = 10;
export const shrinePool = {
  3: ["emberhorn","coralfin","leafwing","glimwing"],
  4: ["ashclaw","frostshell","thornpaw","duskfox"],
  5: ["auralis","noctyra"],
} as const;
export const shrineRules = { fourWithin: 10, fiveWithin: 80 } as const;
export { shrineEquipment, shrineVersion, starterGear, currentGearCode } from "./equipment/shrine.ts";

/** Equipment counts unequipped copies. Items counts distinct positive stacks. */
export const bagCapacity = { equipment: 60, items: 30 } as const;
export const catalystCode = "WILD_DRAKE_SCALE";
export const maxGearLevel = 9;
export type DismantleSelection = { itemId: string; expectedLevel: number };
/** Costs use the destination level. A capped copy has no next recipe. */
export function upgradeRecipe(level: number) {
  if (!Number.isInteger(level) || level < 0 || level >= maxGearLevel) return null;
  const next = level + 1;
  return { next, stones: next, scales: next % 3 === 0 ? 1 : 0 };
}
export const stoneCode = "UPGRADE_STONE";

/** Worn copies live on the pet. Existing over-capacity bags can shrink or swap. */
export function equipmentRoomError(used: number, incoming: number) {
  if (incoming <= 0 || used + incoming <= bagCapacity.equipment) return "";
  return `Equipment bag needs ${incoming} free slot${incoming === 1 ? "" : "s"} (${used}/${bagCapacity.equipment} used). Dismantle equipment at the Forge to make room.`;
}

export function equipmentStars(itemCode: string) {
  // Ownership metadata survives changes to the active banner pool.
  return equipmentDefinition(itemCode)?.stars;
}

// Preview quotes and persisted grants use the same rarity table.
const dismantleStones = { 3: 1, 4: 3, 5: 9 } as const;
export function salvageYield(itemCode: string) {
  const stars = equipmentStars(itemCode);
  return stars ? dismantleStones[stars] : 0;
}

// Base chances per pull. Only the hard dragon guarantee overrides the split within a tier.
export const shrineRates = {
  3: { dragon: 29.5, equipment: 59.6 },
  4: { dragon: 6, equipment: 4 },
  5: { dragon: 0.3, equipment: 0.6 },
} as const;

// One ticket is 0.1 percentage point. RNG bounds must be integers even for decimal rates.
export function shrineTierTickets(stars: keyof typeof shrineRates) {
  const { dragon, equipment } = shrineRates[stars];
  return Math.round(dragon * 10) + Math.round(equipment * 10);
}
export function drawShrineReward(sinceFour: number, sinceFive: number, fiveLimit: number, randomInt: (limit: number) => number) {
  const roll = randomInt(1000);
  const dragonDue = sinceFive >= fiveLimit - 1;
  const five = shrineTierTickets(5);
  const four = shrineTierTickets(4);
  const stars = dragonDue || roll < five ? 5
    : sinceFour >= shrineRules.fourWithin - 1 || roll < five + four ? 4 : 3;
  const rates = shrineRates[stars];
  if (!dragonDue && randomInt(shrineTierTickets(stars)) >= Math.round(rates.dragon * 10)) {
    const items = shrineEquipment[stars];
    return { stars, itemCode: items[randomInt(items.length)]! } as const;
  }
  const dragons = shrinePool[stars];
  return { stars, species: dragons[randomInt(dragons.length)]! } as const;
}

/** Gear at any rarity advances the dragon counter, including during the legacy 50-pull cycle. */
export function resetsDragonGuarantee(reward: ReturnType<typeof drawShrineReward>) {
  return reward.stars === 5 && reward.species !== undefined;
}
/** An old 50-pull cycle expires only when its dragon is granted. */
export function advanceShrineGuarantee(
  state: { pullsSince4Plus: number; pullsSince5: number; fiveWithin: number },
  reward: ReturnType<typeof drawShrineReward>,
) {
  const dragon = resetsDragonGuarantee(reward);
  return {
    pullsSince4Plus: reward.stars >= 4 ? 0 : state.pullsSince4Plus + 1,
    pullsSince5: dragon ? 0 : state.pullsSince5 + 1,
    fiveWithin: dragon ? shrineRules.fiveWithin : state.fiveWithin,
  };
}

export const checkInRewards = Array.from({ length: 7 }, (_, day) =>
  day === 6 ? { eggs: 30, gold: 300 } : { eggs: 10, gold: 100 },
);
