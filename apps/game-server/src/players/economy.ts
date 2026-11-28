import { ConflictException, NotFoundException } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { isPetSpecies, type PetSpecies } from '@gemora/game-core/catalog';
import type { CurrencyCode, EconomyKind, Prisma } from '../generated/prisma/client.js';
import { lockProfile } from './roster.js';

type Tx = Prisma.TransactionClient;
type Asset = { currencyCode: CurrencyCode } | { itemCode: string } | { species: PetSpecies };
const shards = { itemCode: 'MEMORY_SHARD' };
const stones: Asset = { currencyCode: 'PRISM_STONE' };
const bannerPool = 'prism-shrine';
const bannerVersion = 'prism-shrine-v1';
const pool = {
  3: ['emberhorn', 'coralfin', 'leafwing', 'glimwing'],
  4: ['ashclaw', 'frostshell', 'thornpaw', 'duskfox'],
  5: ['auralis', 'noctyra'],
} as const satisfies Record<number, readonly PetSpecies[]>;
const duplicateReward = { 3: 5, 4: 15, 5: 50 } as const;
const exchangePrices = new Map<string, number>([
  ...pool[4].map(species => [species, 50] as const),
  ...pool[5].map(species => [species, 150] as const),
]);
export const exchangeOffers = [...exchangePrices].map(([species, price]) => ({ species, price }));
const receiptSelect = {
  id: true, kind: true, createdAt: true,
  entries: { select: { currencyCode: true, itemCode: true, species: true, delta: true }, orderBy: { id: 'asc' } },
  pulls: { select: { position: true, bannerVersion: true, species: true, stars: true, duplicate: true, shardsGranted: true }, orderBy: { position: 'asc' } },
} satisfies Prisma.EconomyTransactionSelect;

export function gameDate(now: Date) {
  // Prisma represents a PostgreSQL DATE as UTC midnight.
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return new Date(day + 'T00:00:00Z');
}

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
      await tx.inventoryStack.upsert({ where: { profileId_itemCode: { profileId, itemCode } }, create: { profileId, itemCode, quantity: delta }, update: { quantity: { increment: delta } } });
    }
  } else {
    const result = await tx.ownedPet.createMany({ data: { profileId, species: asset.species }, skipDuplicates: true });
    if (!result.count) return false;
  }
  await tx.economyEntry.create({ data: { transactionId, ...asset, delta } });
  return true;
}

export async function dailyLogin(tx: Tx, profileId: string) {
  await lockProfile(tx, profileId);
  const day = gameDate(new Date());
  const rewardCode = 'DAILY_LOGIN';
  const prior = await tx.dailyClaim.findUnique({ where: { profileId_rewardCode_gameDate: { profileId, rewardCode, gameDate: day } } });
  if (prior) return { gameDate: day, awarded: 0 };
  const { id } = await tx.economyTransaction.create({ data: { profileId, kind: 'DAILY_LOGIN', requestKey: day.toISOString().slice(0,10) } });
  await applyAsset(tx, profileId, id, stones, 3);
  await tx.dailyClaim.create({ data: { profileId, rewardCode, gameDate: day, transactionId: id } });
  return { gameDate: day, awarded: 3 };
}

export async function economySnapshot(tx: Tx, profileId: string) {
  const wallets = await tx.playerWallet.findMany({ where: { profileId }, select: { currencyCode: true, balance: true } });
  const inventory = await tx.inventoryStack.findMany({ where: { profileId, quantity: { gt: 0 } }, orderBy: { itemCode: 'asc' }, select: { itemCode: true, quantity: true, item: { select: { name: true } } } });
  const pity = await tx.playerBannerState.findUnique({ where: { profileId_bannerPool: { profileId, bannerPool } }, select: { pullsSince4Plus: true, pullsSince5: true } });
  const balances = { PRISM_STONE: 0, GOLD: 0 };
  for (const wallet of wallets) balances[wallet.currencyCode] = wallet.balance;
  return { balances, inventory, banner: { pool: bannerPool, version: bannerVersion, pullsSince4Plus: pity?.pullsSince4Plus ?? 0, pullsSince5: pity?.pullsSince5 ?? 0 } };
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
    await applyAsset(tx, profileId, id, stones, -10 * count);
    const key = { profileId, bannerPool };
    const saved = await tx.playerBannerState.findUnique({ where: { profileId_bannerPool: key } });
    let pullsSince4Plus = saved?.pullsSince4Plus ?? 0;
    let pullsSince5 = saved?.pullsSince5 ?? 0;
    for (let position = 1; position <= count; position++) {
      const roll = randomInt(100);
      const fiveChance = pullsSince4Plus >= 9 ? 10 : 3;
      let stars: keyof typeof pool = 3;
      if (pullsSince5 >= 49 || roll < fiveChance) stars = 5;
      else if (pullsSince4Plus >= 9 || roll < 30) stars = 4;
      const tier = pool[stars];
      const species = tier[randomInt(tier.length)];
      const duplicate = !await applyAsset(tx, profileId, id, { species }, 1);
      const shardsGranted = duplicate ? duplicateReward[stars] : 0;
      if (duplicate) await applyAsset(tx, profileId, id, shards, shardsGranted);
      await tx.summonPull.create({ data: { transactionId: id, position, bannerVersion, species, stars, duplicate, shardsGranted } });
      pullsSince4Plus = stars >= 4 ? 0 : pullsSince4Plus + 1;
      pullsSince5 = stars === 5 ? 0 : pullsSince5 + 1;
    }
    const counters = { pullsSince4Plus, pullsSince5 };
    await tx.playerBannerState.upsert({ where: { profileId_bannerPool: key }, create: { ...key, ...counters }, update: counters });
  });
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
      else if (gift.itemCode) await applyAsset(tx, profileId, id, { itemCode: gift.itemCode }, gift.quantity);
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
