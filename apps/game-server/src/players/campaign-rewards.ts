import { randomInt } from 'node:crypto';
import { catalystCode, eggItemCode, stoneCode, summonTicketCode } from '@gemora/game-core/economy';
import {
  rollWoodsReward, smallExpBerryCode, woodsRealm, woodsRewardVersion, woodsStageRewards,
  type VictoryStars, type WoodsPrize, type WoodsReceipt, type WoodsReward,
} from '@gemora/game-core/opening';
import type { Prisma } from '../generated/prisma/client.js';
import { applyAsset } from './economy.js';

type Tx = Prisma.TransactionClient;
const prizeItem = {
  egg: eggItemCode, stone: stoneCode, berry: smallExpBerryCode, scale: catalystCode, ticket: summonTicketCode,
};

function redeemPrize(tx: Tx, profileId: string, transactionId: string, prize: WoodsPrize) {
  const asset = prize.kind === 'gold'
    ? { currencyCode: 'GOLD' as const }
    : { itemCode: prizeItem[prize.kind] };
  return applyAsset(tx, profileId, transactionId, asset, prize.quantity, true);
}

export function woodsReceipt(reward: Prisma.JsonValue, pending: number[]): WoodsReceipt {
  return { ...(reward as WoodsReward), pending };
}

/** The player lock spans battle verification, progress, receipt and inventory writes. */
export async function recordWoodsVictory(
  tx: Tx, profileId: string, battleId: string, stage: number, stars: VictoryStars, leafwing: boolean,
  draw: (limit: number) => number = randomInt,
): Promise<WoodsReceipt> {
  const key = { profileId, realm: woodsRealm, stage };
  const previous = await tx.campaignStageProgress.findUnique({ where: { profileId_realm_stage: key } });
  const reward = rollWoodsReward(stage, stars, previous ?? undefined, draw);
  reward.leafwing = leafwing;
  const bestStars = Math.max(stars, previous?.bestStars ?? 0);
  const rewardedStars = woodsStageRewards(stage, reward.firstReward).eggsPerStar ? bestStars : 0;
  const progress = { bestStars, rewardedStars };
  await tx.campaignStageProgress.upsert({
    where: { profileId_realm_stage: key }, create: { ...key, ...progress }, update: progress,
  });
  const { id } = await tx.economyTransaction.create({
    data: { profileId, kind: 'PVE_REWARD', requestKey: battleId, argument: String(stage) },
  });
  const pending: number[] = [];
  for (const [index, prize] of reward.prizes.entries()) {
    if (!await redeemPrize(tx, profileId, id, prize)) pending.push(index);
  }
  // Indices refer to the immutable rolled contents. Freeing a bag slot cannot reroll a chest.
  await tx.campaignRewardReceipt.create({
    data: { profileId, transactionId: id, rewardVersion: woodsRewardVersion, reward, pending },
  });
  return { ...reward, pending };
}

export async function claimWoodsRewards(tx: Tx, profileId: string) {
  // The caller holds the same player lock used for clearing a stage and spending items.
  const receipts = await tx.campaignRewardReceipt.findMany({
    where: { profileId, pending: { isEmpty: false } },
    orderBy: [{ transaction: { createdAt: 'asc' } }, { transactionId: 'asc' }],
    take: 25,
  });
  let claimed = 0;
  for (const receipt of receipts) {
    const { prizes } = woodsReceipt(receipt.reward, receipt.pending);
    const stillPending: number[] = [];
    for (const index of receipt.pending) {
      if (await redeemPrize(tx, profileId, receipt.transactionId, prizes[index]!))
        claimed += prizes[index]!.quantity;
      else stillPending.push(index);
    }
    if (stillPending.length !== receipt.pending.length)
      await tx.campaignRewardReceipt.update({ where: { transactionId: receipt.transactionId }, data: { pending: stillPending } });
  }
  return claimed;
}
