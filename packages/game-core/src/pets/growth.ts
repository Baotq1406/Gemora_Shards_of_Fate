import { shopOffers } from "../shop.ts";
import type { CombatStats } from "./stats.ts";
export const expBerries = shopOffers.filter(
  (offer): offer is typeof offer & { exp: number } => offer.exp !== undefined,
);
export const initialGrowth = { level: 1, exp: 0, cap: 30 };
export type PetGrowth = typeof initialGrowth;
export const expToNext = (level: number) => level * 100;
export const maxPetLevel = 60;
export const capCrystal = (cap: number) =>
  shopOffers.find((o) => o.code === "PET_CAP_CRYSTAL_" + cap);

/** EXP at a locked milestone is carried into the next unlocked tier. At the
 * final cap there is no next tier, so show the excess before consuming. */
export function gainPetExp(state: PetGrowth, earned: number): PetGrowth {
  const { cap } = state;
  let { level, exp } = state;
  exp += earned;
  while (level < cap && exp >= expToNext(level)) {
    exp -= expToNext(level);
    level++;
  }
  return { level, exp: level === maxPetLevel ? 0 : exp, cap };
}

export function berryQuote(state: PetGrowth, amounts: readonly number[]) {
  let remaining = -state.exp;
  for (let level = state.level; level < state.cap; level++)
    remaining += expToNext(level);
  const exp = expBerries.reduce(
    (sum, b, i) => sum + b.exp * (amounts[i] ?? 0),
    0,
  );
  const smallest = Math.min(
    ...expBerries.filter((_, i) => amounts[i] > 0).map((b) => b.exp),
  );
  const allowed =
    amounts.length === expBerries.length &&
    amounts.every((n) => Number.isSafeInteger(n) && n >= 0) &&
    exp > 0 &&
    state.level < state.cap &&
    exp - smallest < remaining;
  return {
    exp,
    allowed,
    after: gainPetExp(state, exp),
    excess: Math.max(0, exp - remaining),
  };
}

export function ascendPet(state: PetGrowth) {
  if (state.level !== state.cap || !capCrystal(state.cap))
    throw new Error("Reach the current level cap first.");
  return gainPetExp({ ...state, cap: state.cap + 10 }, 0);
}

/** Rates for HP and ATK scale the level-one value. The others add flat gains. */
export type PetStatGrowth = {
  hpRateBp: number;
  atkRateBp: number;
  speedTenths: number;
  critRateBp: number;
  critDamageBp: number;
  dodgeRateBp: number;
};

/** Apply cumulative gains before adding gear, so rounding is independent of
 * whether levels were earned one at a time or in a single feed. */
export function applyPetLevel(
  base: CombatStats,
  growth: PetStatGrowth,
  level: number,
): CombatStats {
  const levelsGained = Math.min(level, maxPetLevel) - 1;
  return {
    maxHp:
      base.maxHp + Math.floor((base.maxHp * growth.hpRateBp * levelsGained) / 10_000),
    atk:
      base.atk + Math.floor((base.atk * growth.atkRateBp * levelsGained) / 10_000),
    speed: (base.speed * 10 + growth.speedTenths * levelsGained) / 10,
    critRateBp: base.critRateBp + growth.critRateBp * levelsGained,
    critDamageBp: base.critDamageBp + growth.critDamageBp * levelsGained,
    dodgeRateBp: base.dodgeRateBp + growth.dodgeRateBp * levelsGained,
  };
}
