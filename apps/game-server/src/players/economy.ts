import { berryQuote, capCrystal, ascendPet, expBerries } from '@gemora/game-core';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { createHash, randomInt } from 'node:crypto';
import { isPetSpecies, type PetSpecies } from '@gemora/game-core/catalog';
import type { CurrencyCode, EconomyKind, Prisma } from '../generated/prisma/client.js';
import { lockProfile } from './roster.js';
import { checkInCode, checkInStatus } from './check-in.js';
import { requireEquipmentRoom } from "./equipment.js";
import { shrineVersion as bannerVersion, currentGearCode, bagCapacity, catalystCode, upgradeRecipe, salvageYield, stoneCode, drawShrineReward, eggItemCode, eggsPerSummon, advanceShrineGuarantee, shrineRules as rules, summonTicketCode, type SummonPayment } from '@gemora/game-core/economy';

import { dragonSealCode, duplicateSeals, shopOffers } from "@gemora/game-core/shop";
import type { DismantleSelection } from '@gemora/game-core/economy';

type Tx = Prisma.TransactionClient;
type Asset = { currencyCode: CurrencyCode } | { itemCode: string } | { species: PetSpecies };
const shards = { itemCode: dragonSealCode };
const eggs = { itemCode: eggItemCode };
// The version identifies receipts. This stable pool key carries pity across releases.
const bannerPool = 'prism-shrine';
const summonBatchSelect = {
  id: true, createdAt: true,
  pulls: { select: { position: true, bannerVersion: true, species: true, itemCode: true, stars: true, duplicate: true, shardsGranted: true }, orderBy: { position: 'asc' } },
} satisfies Prisma.EconomyTransactionSelect;
const receiptSelect = {
  ...summonBatchSelect, kind: true,
  entries: { select: { currencyCode: true, itemCode: true, species: true, delta: true }, orderBy: { id: 'asc' } },
} satisfies Prisma.EconomyTransactionSelect;

function receipt(tx: Tx, id: string) {
  return tx.economyTransaction.findUniqueOrThrow({ where: { id }, select: receiptSelect });
}

// All callers hold the player's row lock until the balance and ledger both commit.
export async function applyAsset(tx: Tx, profileId: string, transactionId: string, asset: Asset, delta: number, deferIfFull = false) {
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
    if (await tx.equipmentDefinition.findUnique({where:{itemCode}})) throw new ConflictException('Equipment must be granted as individual copies.');
    if (delta < 0) {
      const result = await tx.inventoryStack.updateMany({ where: { profileId, itemCode, quantity: { gte: -delta } }, data: { quantity: { increment: delta } } });
      if (!result.count) throw new ConflictException({code: 'INSUFFICIENT_ITEMS', message: 'Not enough items.'});
    } else {
      const stack = await tx.inventoryStack.findUnique({ where: { profileId_itemCode: { profileId, itemCode } } });
      if (!stack?.quantity && await tx.inventoryStack.count({ where: { profileId, quantity: { gt: 0 } } }) >= bagCapacity.items) {
        if (deferIfFull) return false;
        throw new ConflictException({ code: "ITEM_BAG_FULL", message: "Items bag is full. Use an item stack to free a slot." });
      }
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

export function inventoryStacks(tx: Tx, profileId: string) {
  return tx.inventoryStack.findMany({ where: { profileId, quantity: { gt: 0 } }, orderBy: { itemCode: 'asc' }, select: { itemCode: true, quantity: true, item: { select: { name: true } } } });
}

/** Callers hold the profile lock and commit copies and ledger together. */
async function grantEquipment(tx: Tx, profileId: string, transactionId: string, itemCode: string, quantity: number) {
  if (!await tx.equipmentDefinition.findUnique({where:{itemCode}})) throw new ConflictException('Unknown equipment.');
  await requireEquipmentRoom(tx, profileId, quantity);
  await tx.ownedEquipment.createMany({data:Array.from({length:quantity},()=>({profileId,itemCode}))});
  await tx.economyEntry.create({data:{transactionId,itemCode,delta:quantity}});
}

export async function economySnapshot(tx: Tx, profileId: string, now = new Date()) {
  const wallets = await tx.playerWallet.findMany({ where: { profileId }, select: { currencyCode: true, balance: true } });
  const inventory = await inventoryStacks(tx, profileId);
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

export function summon(tx: Tx, profileId: string, requestKey: string, count: 1 | 10, payment: SummonPayment = 'eggs', expectedVersion?: string) {
  const argument = payment === 'tickets' ? `${count}:tickets` : String(count);
  return playerAction(tx, profileId, 'SUMMON', requestKey, argument, async id => {
    // Check only new draws. A retry must still recover a committed v5 receipt.
    if (expectedVersion !== undefined && expectedVersion !== bannerVersion)
      throw new ConflictException({ code: 'BANNER_CHANGED', message: 'The Shrine has changed. Reload before summoning.' });
    // Reserve for the largest possible result before spending a balance or advancing pity.
    await requireEquipmentRoom(tx, profileId, count);
    if (payment === 'tickets') await applyAsset(tx, profileId, id, { itemCode: summonTicketCode }, -count);
    else await applyAsset(tx, profileId, id, eggs, -eggsPerSummon * count);
    const key = { profileId, bannerPool };
    const saved = await tx.playerBannerState.findUnique({ where: { profileId_bannerPool: key } });
    let state = {
      pullsSince4Plus: saved?.pullsSince4Plus ?? 0,
      pullsSince5: saved?.pullsSince5 ?? 0,
      fiveWithin: saved?.legacyFiveGuarantee ? 50 : rules.fiveWithin,
    };
    for (let position = 1; position <= count; position++) {
      const reward = drawShrineReward(state.pullsSince4Plus, state.pullsSince5, state.fiveWithin, randomInt);
      const { stars } = reward;
      let duplicate = false;
      if (reward.itemCode !== undefined) {
        const itemCode = reward.itemCode;
        await grantEquipment(tx, profileId, id, itemCode, 1);
      } else {
        duplicate = !await applyAsset(tx, profileId, id, { species: reward.species }, 1);
      }
      const shardsGranted = duplicate ? duplicateSeals[stars] : 0;
      if (duplicate) await applyAsset(tx, profileId, id, shards, shardsGranted);
      await tx.summonPull.create({ data: { transactionId: id, position, bannerVersion, ...reward, duplicate, shardsGranted } });
      state = advanceShrineGuarantee(state, reward);
    }
    const counters = { pullsSince4Plus: state.pullsSince4Plus, pullsSince5: state.pullsSince5, legacyFiveGuarantee: state.fiveWithin === 50 };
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

export function dismantleBatch(tx: Tx, profileId: string, requestKey: string, items: DismantleSelection[]) {
  const levels = new Map(items.map(({ itemId, expectedLevel }) => [itemId, expectedLevel]));
  if (!items.length || items.length > bagCapacity.equipment || levels.size !== items.length) {
    throw new BadRequestException(`Choose 1 to ${bagCapacity.equipment} different equipment copies.`);
  }
  const ids = [...levels.keys()].sort();
  const argument = createHash('sha256').update(JSON.stringify(ids.map(id => [id, levels.get(id)]))).digest('hex');
  return playerAction(tx, profileId, 'DISMANTLE', 'batch/' + requestKey, argument, async transactionId => {
    // The profile lock in playerAction also covers equip, enhance and single dismantle.
    const where = { profileId, id: { in: ids }, equippedSpecies: null };
    const copies = await tx.ownedEquipment.findMany({ where, select: { id: true, itemCode: true, level: true } });
    const changed = () => new ConflictException({
      code: 'DISMANTLE_SELECTION_CHANGED',
      message: 'Equipment changed. Review the selection again.',
    });
    if (copies.length !== ids.length) throw changed();
    let stones = 0;
    const quantities = new Map<string, number>();
    for (const copy of copies) {
      if (copy.level !== levels.get(copy.id)) throw changed();
      const amount = salvageYield(copy.itemCode);
      if (!amount) throw changed();
      stones += amount;
      quantities.set(copy.itemCode, (quantities.get(copy.itemCode) ?? 0) + 1);
    }
    await applyAsset(tx, profileId, transactionId, { itemCode: stoneCode }, stones);
    await tx.ownedEquipment.deleteMany({ where });
    await tx.economyEntry.createMany({
      data: [...quantities].map(([itemCode, quantity]) => ({ transactionId, itemCode, delta: -quantity })),
    });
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

export function growPet(tx: Tx, profileId: string, species: PetSpecies, requestKey: string, quantities: number[] | number) {
  const ascending = typeof quantities === 'number';
  const argument = species + '/' + JSON.stringify(quantities);
  return playerAction(tx, profileId, ascending ? 'PET_ASCEND' : 'PET_FEED', requestKey, argument, async id => {
    const pet = await tx.ownedPet.findUnique({where:{profileId_species:{profileId,species}}});
    if (!pet) throw new NotFoundException('Pet not owned.');
    const state = {level:pet.level, exp:pet.exp, cap:pet.levelCap};
    let next;
    if (ascending) {
      const crystal = capCrystal(state.cap);
      if (quantities !== state.cap || state.level !== state.cap || !crystal) throw new ConflictException('Reach the current level cap first.');
      next = ascendPet(state);
      await applyAsset(tx,profileId,id,{itemCode:crystal.code},-1);
    } else {
      const quote = berryQuote(state, quantities);
      if (!quote.allowed) throw new ConflictException('Invalid berry selection or level cap reached.');
      for (const [index, berry] of expBerries.entries()) {
        if (quantities[index]) await applyAsset(tx,profileId,id,{itemCode:berry.code},-quantities[index]!);
      }
      next = quote.after;
    }
    await tx.ownedPet.update({where:{profileId_species:{profileId,species}},data:{level:next.level,exp:next.exp,levelCap:next.cap}});
  });
}

export function exchange(tx: Tx, profileId: string, requestKey: string, itemCode: string, quantity: number) {
  return playerAction(tx, profileId, 'EXCHANGE', requestKey, itemCode + '/' + quantity, async id => {
    const offer = shopOffers.find(entry => entry.code === itemCode);
    if (!offer || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new ConflictException('Invalid shop selection.');
    const amount = offer.amount * quantity;
    await applyAsset(tx, profileId, id, offer.group === 'Forge' ? { currencyCode: 'GOLD' } : shards, -offer.price * quantity);
    if (offer.group === 'Equipment') {
      await grantEquipment(tx, profileId, id, itemCode, amount);
    } else await applyAsset(tx, profileId, id, { itemCode }, amount);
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
          await grantEquipment(tx, profileId, id, currentGearCode(itemCode), gift.quantity);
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

/** Page by committed batches so a ten-pull always stays together, even across banner versions. */
export async function summonHistory(tx: Tx, profileId: string, after?: string) {
  const pageSize = 25;
  const batches = await tx.economyTransaction.findMany({
    where: { profileId, kind: 'SUMMON' },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    ...(after && { cursor: { profileId_id: { profileId, id: after } }, skip: 1 }),
    select: summonBatchSelect,
    take: pageSize + 1,
  });
  const hasMore = batches.length > pageSize;
  if (hasMore) batches.pop();
  return { batches, nextCursor: hasMore ? batches[pageSize - 1]!.id : null };
}

export async function inbox(tx: Tx, profileId: string, after?: string) {
  const messages = await tx.playerMail.findMany({ where: { profileId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 25,
    ...(after && { cursor: { id: after, profileId }, skip: 1 }), select: { id: true, subject: true, createdAt: true, expiresAt: true, readAt: true, claimedAt: true, attachments: {
      orderBy: { position: 'asc' }, select: { currencyCode: true, itemCode: true, species: true, quantity: true },
    } } });
  // Unclaimed gifts show the same replacement that claimMail will issue.
  for (const mail of messages) {
    if (mail.claimedAt) continue;
    for (const gift of mail.attachments) {
      if (gift.itemCode) gift.itemCode = currentGearCode(gift.itemCode);
    }
  }
  return messages;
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
