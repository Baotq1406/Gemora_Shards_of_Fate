import { isPetSpecies, petCatalog } from '@gemora/game-core/catalog';
import type { Prisma } from '../generated/prisma/client.js';

type Transaction = Prisma.TransactionClient;
export async function lockProfile(tx: Transaction, profileId: string) {
  await tx.$queryRaw`SELECT id FROM "PlayerProfile" WHERE id = ${profileId}::uuid FOR UPDATE`;
}

// The caller holds the profile lock. A retry preserves both level and formation.
export async function grantPet(tx: Transaction, profileId: string, species: 'gem' | 'leafwing') {
  const reward = species === 'gem' ? 'starter-gem' : 'woods-leafwing';
  const inserted = await tx.playerGrant.createMany({ data: { profileId, reward }, skipDuplicates: true });
  if (!inserted.count) return;
  const equipped = await tx.ownedPet.findMany({ where: { profileId, slot: { not: null } }, select: { slot: true } });
  const slot = species === 'gem' && equipped.length ? null : [1, 2, 3].find(n => equipped.every(p => p.slot !== n)) ?? null;
  await tx.ownedPet.upsert({ where: { profileId_species: { profileId, species } }, create: { profileId, species, slot }, update: {} });
}
export async function roster(tx: Transaction, profileId: string) {
  const profile = await tx.playerProfile.findUniqueOrThrow({ where: { id: profileId }, select: {
    openingCleared: true,
    campaignProgress: { orderBy: [{ realm: 'asc' }, { stage: 'asc' }], select: { realm: true, stage: true, bestStars: true, rewardedStars: true } },
    pets: { orderBy: [{ slot: 'asc' }, { species: 'asc' }], select: { species: true, level: true, exp: true, levelCap: true, slot: true } }
  } });
  const pendingCampaignRewards = await tx.campaignRewardReceipt.count({ where: { profileId, pending: { isEmpty: false } } });
  return { openingCleared: profile.openingCleared, campaignProgress: profile.campaignProgress, pendingCampaignRewards, pets: profile.pets.map(pet => {
    const species = pet.species;
    if (!isPetSpecies(species)) throw new Error('Unknown species in saved roster.');
    return { ...pet, species, name: petCatalog[species].name, element: petCatalog[species].element };
  }) };
}
