import { ConflictException, NotFoundException } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { isPetSpecies, type PetSpecies } from '@gemora/game-core/catalog';
import type { CurrencyCode, EconomyKind, Prisma } from '../generated/prisma/client.js';
import { lockProfile } from './roster.js';
import { checkInCode, checkInStatus } from './check-in.js';
import { requireEquipmentRoom } from "./equipment.js";
import { bagCapacity, catalystCode, upgradeRecipe, salvageYield, stoneCode, drawShrineReward, eggItemCode, eggsPerSummon, resetsDragonGuarantee, shrinePool as pool, shrineRules as rules } from '@gemora/game-core/economy';

type Tx = Prisma.TransactionClient;
type Asset = { currencyCode: CurrencyCode } | { itemCode: string } | { species: PetSpecies };
const shards = { itemCode: 'MEMORY_SHARD' };
const eggs = { itemCode: eggItemCode };
const bannerPool = 'prism-shrine';
const bannerVersion = 'prism-shrine-v5';
const duplicateReward = { 3: 5, 4: 15, 5: 50 } as const;
const exchangePrices = new Map<string, number>([
  ...pool[4].map(species => [species, 50] as const),
  ...pool[5].map(species => [species, 150] as const),
]);
export const exchangeOffers = [...exchangePrices].map(([species, price]) => ({ species, price }));
const receiptSelect = {
  id: true, kind: true, createdAt: true,
  entries: { select: { currencyCode: true, itemCode: true, species: true, delta: true }, orderBy: { id: 'asc' } },
  pulls: { select: { position: true, bannerVersion: true, species: true, itemCode: true, stars: true, duplicate: true, shardsGranted: true }, orderBy: { position: 'asc' } },
} satisfies Prisma.EconomyTransactionSelect;

function receipt(tx: Tx, id: string) {
  return tx.economyTransaction.findUniqueOrThrow({ where: { id }, select: receiptSelect });
}

// All callers hold the player's row lock until the balance and ledger both commit.
async function applyAsset(tx: Tx, profileId: string, transactionId: string, asset: Asset, delta: number) {
  if ('currencyCode' in asset) {
    const { currencyCode } = asset;
    if (delta < 0) {
      const result = await tx.playerWallet.updateMany({ where: { profileId, currencyCode, balance: { gte: -delta } }, data: { balance: { increment: delta } } });
      if (!result.count) throw new ConflictException({code: 'INSUFFICIENT_FUNDS', message: 'Not enough currency.'});
    } else {
      await tx.playerWallet.upsert({ where: { profileId_currencyCode: { profileId, currencyCode } }, create: { profileId, currencyCode, balance: delta }, update: { balance: { increment: delta } } });
    }
  } else if ('itemCode' in asset) {
    const { itemCode } = asset;
    if (delta < 0) {
      const result = await tx.inventoryStack.updateMany({ where: { profileId, itemCode, quantity: { gte: -delta } }, data: { quantity: { increment: delta } } });
      if (!result.count) throw new ConflictException({code: 'INSUFFICIENT_ITEMS', message: 'Not enough items.'});
    } else {
      const stack = await tx.inventoryStack.findUnique({ where: { profileId_itemCode: { profileId, itemCode } } });
      if (!stack?.quantity && await tx.inventoryStack.count({ where: { profileId, quantity: { gt: 0 } } }) >= bagCapacity)
        throw new ConflictException({ code: "ITEM_BAG_FULL", message: "Items bag is full. Use an item stack to free a slot." });
      await tx.inventoryStack.upsert({ where: { profileId_itemCode: { profileId, itemCode } }, create: { profileId, itemCode, quantity: delta }, update: { quantity: { increment: delta } } });
    }
  } else {
    const result = await tx.ownedPet.createMany({ data: { profileId, species: asset.species }, skipDuplicates: true });
    if (!result.count) return false;
  }
  await tx.economyEntry.create({ data: { transactionId, ...asset, delta } });
  return true;
}

export async function claimCheckIn(tx: Tx, profileId: string, expectedDate: string) {
  await lockProfile(tx, profileId);
  const now = new Date();
  const state = await checkInStatus(tx, profileId, now);
  if (expectedDate !== state.gameDate) throw new ConflictException({ code: 'CHECKIN_DATE_CHANGED', message: 'The check-in day has changed.' });
  if (state.canClaim) {
    const cycleDay = state.claimedDays + 1;
    const reward = state.rewards[cycleDay - 1]!;
    const { id } = await tx.economyTransaction.create({ data: { profileId, kind: 'CHECKIN_CLAIM', requestKey: state.gameDate } });
    await applyAsset(tx, profileId, id, eggs, reward.eggs);
    await applyAsset(tx, profileId, id, { currencyCode: 'GOLD' }, reward.gold);
    await tx.dailyClaim.create({ data: { profileId, rewardCode: checkInCode, gameDate: new Date(state.gameDate + 'T00:00:00Z'), cycleDay, transactionId: id } });
  }
  return economySnapshot(tx, profileId, now);
}

export async function economySnapshot(tx: Tx, profileId: string, now = new Date()) {
  const wallets = await tx.playerWallet.findMany({ where: { profileId }, select: { currencyCode: true, balance: true } });
  const inventory = await tx.inventoryStack.findMany({ where: { profileId, quantity: { gt: 0 } }, orderBy: { itemCode: 'asc' }, select: { itemCode: true, quantity: true, item: { select: { name: true } } } });
  const pity = await tx.playerBannerState.findUnique({ where: { profileId_bannerPool: { profileId, bannerPool } } });
  const balances = { GOLD: 0 };
  for (const wallet of wallets) balances[wallet.currencyCode] = wallet.balance;
  return { balances, inventory, checkIn: await checkInStatus(tx, profileId, now), banner: { pool: bannerPool, version: bannerVersion, fiveWithin: pity?.legacyFiveGuarantee ? 50 : rules.fiveWithin, pullsSince4Plus: pity?.pullsSince4Plus ?? 0, pullsSince5: pity?.pullsSince5 ?? 0 } };
}

async function playerAction(tx: Tx, profileId: string, kind: EconomyKind, requestKey: string, argument: string, work: (id: string) => Promise<void>) {
  await lockProfile(tx, profileId);
  const prior = await tx.economyTransaction.findUnique({ where: { profileId_kind_requestKey: { profileId, kind, requestKey } } });
  if (prior) {
    if (prior.argument !== argument) throw new ConflictException({code: 'REQUEST_KEY_REUSED', message: 'This request key was used for another selection.'});
    return receipt(tx, prior.id);
  }
  const { id } = await tx.economyTransaction.create({ data: { profileId, kind, requestKey, argument } });
  await work(id);
  return receipt(tx, id);
}

export function summon(tx: Tx, profileId: string, requestKey: string, count: 1 | 10) {
  return playerAction(tx, profileId, 'SUMMON', requestKey, String(count), async id => {
    // Reserve for the largest possible result before spending eggs or advancing pity.
    await requireEquipmentRoom(tx, profileId, count);
    await applyAsset(tx, profileId, id, eggs, -eggsPerSummon * count);
    const key = { profileId, bannerPool };
    const saved = await tx.playerBannerState.findUnique({ where: { profileId_bannerPool: key } });
    let pullsSince4Plus = saved?.pullsSince4Plus ?? 0;
    let pullsSince5 = saved?.pullsSince5 ?? 0;
    let legacyFiveGuarantee = saved?.legacyFiveGuarantee ?? false;
    for (let position = 1; position <= count; position++) {
      const reward = drawShrineReward(pullsSince4Plus, pullsSince5, legacyFiveGuarantee ? 50 : rules.fiveWithin, randomInt);
      const { stars } = reward;
      let duplicate = false;
      if (reward.itemCode) {
        const itemCode = reward.itemCode;
        await tx.ownedEquipment.create({ data: { profileId, itemCode } });
        await tx.economyEntry.create({ data: { transactionId: id, itemCode, delta: 1 } });
      } else {
        duplicate = !await applyAsset(tx, profileId, id, { species: reward.species }, 1);
      }
      const shardsGranted = duplicate ? duplicateReward[stars] : 0;
      if (duplicate) await applyAsset(tx, profileId, id, shards, shardsGranted);
      await tx.summonPull.create({ data: { transactionId: id, position, bannerVersion, ...reward, duplicate, shardsGranted } });
      const dragonGranted = resetsDragonGuarantee(reward);
      if (dragonGranted) legacyFiveGuarantee = false;
      pullsSince4Plus = stars >= 4 ? 0 : pullsSince4Plus + 1;
      pullsSince5 = dragonGranted ? 0 : pullsSince5 + 1;
    }
    const counters = { pullsSince4Plus, pullsSince5, legacyFiveGuarantee };
    await tx.playerBannerState.upsert({ where: { profileId_bannerPool: key }, create: { ...key, ...counters }, update: counters });
  });
}

/** A copy is consumed only once. Its immutable ID is also the replay key. */
export function dismantle(tx: Tx, profileId: string, copyId: string) {
  return playerAction(tx, profileId, 'DISMANTLE', copyId, copyId, async transactionId => {
    const copy = await tx.ownedEquipment.findFirst({ where: { profileId, id: copyId } });
    if (!copy) throw new NotFoundException("Equipment is no longer in your bag.");
    if (copy.equippedSpecies) throw new ConflictException("Unequip this item before dismantling it.");
    const amount = salvageYield(copy.itemCode);
    if (!amount) throw new ConflictException("This item cannot be dismantled.");
    await applyAsset(tx, profileId, transactionId, { itemCode: stoneCode }, amount);
    await tx.ownedEquipment.delete({ where: { id: copy.id } });
    await tx.economyEntry.create({ data: { transactionId, itemCode: copy.itemCode, delta: -1 } });
  });
}

export function enhance(tx: Tx, profileId: string, copyId: string, level: number) {
  // A particular copy can enter a given level once, even if a client retries after losing the response.
  const key = copyId + "/" + level;
  return playerAction(tx, profileId, 'ENHANCE', key, key, async transactionId => {
    const copy = await tx.ownedEquipment.findFirst({ where: {id: copyId, profileId} });
    if (!copy) throw new NotFoundException("Equipment is no longer available.");
    if (copy.level !== level) throw new ConflictException("Equipment level changed. Refresh the Forge.");
    const recipe = upgradeRecipe(level);
    if (!recipe) throw new ConflictException("Equipment has reached +9.");
    await applyAsset(tx, profileId, transactionId, {itemCode: stoneCode}, -recipe.stones);
    if (recipe.scales) await applyAsset(tx, profileId, transactionId, {itemCode: catalystCode}, -recipe.scales);
    await tx.ownedEquipment.update({where:{id:copyId},data:{level:recipe.next}});
  });
}

/** Called only after replaying a winning PvE ticket. The receipt outlives expired tickets. */
export function grantVictoryScale(tx: Tx, profileId: string, battleId: string, stage: number) {
  return playerAction(tx, profileId, 'PVE_REWARD', battleId, String(stage), id =>
    applyAsset(tx, profileId, id, {itemCode: catalystCode}, 1).then(() => undefined));
}

export function exchange(tx: Tx, profileId: string, requestKey: string, species: PetSpecies) {
  return playerAction(tx, profileId, 'EXCHANGE', requestKey, species, async id => {
    const price = exchangePrices.get(species);
    if (!price) throw new ConflictException('This pet is unavailable in the exchange.');
    if (!await applyAsset(tx, profileId, id, { species }, 1)) throw new ConflictException('Pet already owned.');
    await applyAsset(tx, profileId, id, shards, -price);
  });
}

export function claimMail(tx: Tx, profileId: string, mailId: string) {
  return playerAction(tx, profileId, 'MAIL_CLAIM', mailId, mailId, async id => {
    const mail = await tx.playerMail.findFirst({ where: { id: mailId, profileId }, include: { attachments: { orderBy: { position: 'asc' } } } });
    if (!mail) throw new NotFoundException('Mail not found.');
    const now = new Date();
    if (mail.expiresAt && mail.expiresAt <= now) throw new ConflictException('Mail expired.');
    for (const gift of mail.attachments) {
      if (gift.currencyCode) await applyAsset(tx, profileId, id, { currencyCode: gift.currencyCode }, gift.quantity);
      else if (gift.itemCode) {
        const itemCode = gift.itemCode;
        if (itemCode === catalystCode) throw new ConflictException('Wild Drake Scales are earned in PvE.');
        const gear = await tx.equipmentDefinition.findUnique({ where: { itemCode } });
        if (gear) {
          await requireEquipmentRoom(tx, profileId, gift.quantity);
          await tx.ownedEquipment.createMany({ data: Array.from({ length: gift.quantity }, () => ({ profileId, itemCode })) });
          await tx.economyEntry.create({ data: { transactionId: id, itemCode, delta: gift.quantity } });
        } else await applyAsset(tx, profileId, id, { itemCode }, gift.quantity);
      }
      else if (gift.species && isPetSpecies(gift.species)) await applyAsset(tx, profileId, id, { species: gift.species }, 1);
      else throw new ConflictException('This mail contains an unavailable reward.');
    }
    await tx.playerMail.update({ where: { id: mailId }, data: { readAt: mail.readAt ?? now, claimedAt: now, transactionId: id } });
  });
}

export function history(tx: Tx, profileId: string, after?: string) {
  return tx.economyTransaction.findMany({ where: { profileId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 25,
    ...(after && { cursor: { profileId_id: { profileId, id: after } }, skip: 1 }), select: receiptSelect });
}

export function inbox(tx: Tx, profileId: string, after?: string) {
  return tx.playerMail.findMany({ where: { profileId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 25,
    ...(after && { cursor: { id: after, profileId }, skip: 1 }), select: { id: true, subject: true, createdAt: true, expiresAt: true, readAt: true, claimedAt: true, attachments: {
      orderBy: { position: 'asc' }, select: { currencyCode: true, itemCode: true, species: true, quantity: true },
    } } });
}

export async function hasMailUpdates(tx: Tx, profileId: string) {
  const mail = await tx.playerMail.findFirst({
    where: { profileId, OR: [
      { readAt: null },
      { claimedAt: null, attachments: { some: {} }, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
    ] },
    select: { id: true },
  });
  return { hasUpdates: mail !== null };
}
