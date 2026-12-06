import type { Battle } from "../battle/types.ts";

type RandomInt = (limit: number) => number;
export type VictoryStars = 1 | 2 | 3;
export type WoodsPrizeKind = "gold" | "egg" | "stone" | "berry" | "scale" | "ticket";
export type WoodsChest = "forest" | "eggs";
export type WoodsPrize = { kind: WoodsPrizeKind; quantity: number; chest?: WoodsChest };
export type WoodsReward = {
  stars: VictoryStars;
  firstReward: boolean;
  leafwing: boolean;
  prizes: WoodsPrize[];
};
export type WoodsReceipt = WoodsReward & { pending: number[] };
export type CampaignProgress = { realm: string; stage: number; bestStars: number; rewardedStars: number };

// A progress row exists once this reward table has been used for an encounter.
// Legacy openingCleared alone is not evidence that the new rewards were paid.
export const woodsRewardVersion = 1;
export const woodsRealm = "nature";
export const woodsIntroTickets = 10;
export const eggsPerNewStar = 3;
export const smallExpBerryCode = "PET_EXP_BERRY_SMALL";
const gold = [[0, 0], [30, 8], [35, 9], [50, 12], [45, 11], [50, 12], [55, 13], [70, 16], [75, 18], [100, 25]];
const extras = [[0, 0], [5, 5], [5, 5], [8, 7], [6, 6], [6, 6], [6, 6], [8, 8], [8, 8], [8, 8]];
export const forestChest = { chance: 10, berries: { chance: 40, min: 3, max: 5 }, gold: { chance: 20, min: 40, max: 60 }, scaleChance: 40 } as const;
export const bossEggChest = { first: { chance: 100, min: 5, max: 10 }, replay: { chance: 3, min: 1, max: 3 } } as const;

export function woodsStageRewards(stage: number, firstReward: boolean) {
  const [firstGold, replayGold] = gold[stage - 1]!;
  const [stoneChance, berryChance] = extras[stage - 1]!;
  return {
    gold: firstReward ? firstGold! : replayGold!,
    stoneChance: stoneChance!,
    berryChance: berryChance!,
    eggsPerStar: stage >= 2 && stage <= 8 ? eggsPerNewStar : 0,
    tickets: stage === 1 && firstReward ? woodsIntroTickets : 0,
    forest: stage >= 9 ? forestChest : undefined,
    eggChest: stage === 10 ? (firstReward ? bossEggChest.first : bossEggChest.replay) : undefined,
  };
}

/** The replay keeps every starting hero, with fainted heroes at zero HP. */
export function victoryStars({ heroes }: Pick<Battle, "heroes">): VictoryStars {
  const remaining = heroes.reduce((total, hero) => total + Math.max(0, hero.hp), 0);
  const maximum = heroes.reduce((total, hero) => total + hero.maxHp, 0);
  const allAlive = heroes.every((hero) => hero.hp > 0);
  const halfHp = remaining * 2 >= maximum;
  return allAlive && halfHp ? 3 : allAlive || halfHp ? 2 : 1;
}

export function rollWoodsReward(
  stage: number,
  stars: VictoryStars,
  progress: Pick<CampaignProgress, "rewardedStars"> | undefined,
  randomInt: RandomInt,
): WoodsReward {
  const firstReward = !progress;
  const rewards = woodsStageRewards(stage, firstReward);
  const prizes: WoodsPrize[] = [];
  if (rewards.gold) prizes.push({ kind: "gold", quantity: rewards.gold });
  if (rewards.tickets) prizes.push({ kind: "ticket", quantity: rewards.tickets });
  const newStars = Math.max(0, stars - (progress?.rewardedStars ?? 0));
  const starEggs = newStars * rewards.eggsPerStar;
  if (starEggs) prizes.push({ kind: "egg", quantity: starEggs });
  if (rewards.stoneChance || rewards.berryChance) {
    const roll = randomInt(100);
    if (roll < rewards.stoneChance) prizes.push({ kind: "stone", quantity: 1 });
    else if (roll < rewards.stoneChance + rewards.berryChance)
      prizes.push({ kind: "berry", quantity: 1 });
  }
  const amount = ({ min, max }: { min: number; max: number }) => min + randomInt(max - min + 1);
  const forest = rewards.forest;
  if (forest && randomInt(100) < forest.chance) {
    const roll = randomInt(100);
    if (roll < forest.berries.chance)
      prizes.push({ kind: "berry", quantity: amount(forest.berries), chest: "forest" });
    else if (roll < forest.berries.chance + forest.gold.chance)
      prizes.push({ kind: "gold", quantity: amount(forest.gold), chest: "forest" });
    else prizes.push({ kind: "scale", quantity: 1, chest: "forest" });
  }
  const eggChest = rewards.eggChest;
  if (eggChest && (eggChest.chance === 100 || randomInt(100) < eggChest.chance))
    prizes.push({ kind: "egg", quantity: amount(eggChest), chest: "eggs" });
  return { stars, firstReward, leafwing: false, prizes };
}
