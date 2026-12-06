import {
  combatStats,
  enhancedBonus,
  equipmentSetProgress,
  type Species,
  type TeamBuild,
} from "@gemora/game-core";
import { ConflictException } from "@nestjs/common";
import { bagCapacity, equipmentRoomError, equipmentStars } from "@gemora/game-core/economy";
import { equippedSpecies } from "@gemora/game-core/catalog";
import type { Prisma } from "../generated/prisma/client.js";
import { roster } from "./roster.js";

type Tx = Prisma.TransactionClient;
export const starterGear = [
  "FANG_CHARM",
  "WIND_FEATHER",
  "RUBY_LENS",
  "VITAL_SEED",
];

/** The profile lock serializes capacity checks with equipment and economy writes. */
export async function requireEquipmentRoom(tx: Tx, profileId: string, incoming: number) {
  if (incoming <= 0) return;
  const used = await tx.ownedEquipment.count({ where: { profileId, equippedSpecies: null } });
  const message = equipmentRoomError(used, incoming);
  if (message) throw new ConflictException({ code: "EQUIPMENT_BAG_FULL", message });
}

export async function grantStarterGear(tx: Tx, profileId: string) {
  const claimed = await tx.playerGrant.findUnique({ where: { profileId_reward: { profileId, reward: "starter-equipment" } } });
  if (claimed) return;
  // Defer an old profile's missing grant until space opens. It must still be able to open Bag.
  const used = await tx.ownedEquipment.count({ where: { profileId, equippedSpecies: null } });
  if (used + starterGear.length > bagCapacity) return;
  const grant = await tx.playerGrant.createMany({
    data: { profileId, reward: "starter-equipment" },
    skipDuplicates: true,
  });
  if (grant.count)
    await tx.ownedEquipment.createMany({
      data: starterGear.map((itemCode) => ({ profileId, itemCode })),
    });
}

export async function equipment(tx: Tx, profileId: string, wornOnly = false) {
  const copies = await tx.ownedEquipment.findMany({
    where: { profileId, ...(wornOnly ? { equippedSpecies: { not: null } } : {}) },
    orderBy: [{ itemCode: "asc" }, { id: "asc" }],
    include: { definition: { include: { item: { select: { name: true } } } } },
  });
  return copies.map(
    ({ id, itemCode, equippedSpecies, equipSlot, level, definition }) => {
      const { item, atkFlat, hpFlat, speedFlat, critRateBp, critDamageBp, dodgeRateBp } = definition;
      const bonus = { atkFlat, hpFlat, speedFlat, critRateBp, critDamageBp, dodgeRateBp };
      return {
        id,
        itemCode,
        name: item.name,
        stars: equipmentStars(itemCode) ?? null,
        equippedSpecies,
        equipSlot,
        level,
        baseBonus: bonus,
        bonus: enhancedBonus(bonus, level),
      };
    },
  );
}

export async function equippedTeam(tx: Tx, profileId: string) {
  const current = await roster(tx, profileId);
  const team = equippedSpecies(current.pets);
  const items = await equipment(tx, profileId, true);
  const builds: TeamBuild = {};
  for (const species of team) {
    const worn = items.filter((i) => i.equippedSpecies === species);
    const level = current.pets.find(p => p.species === species)!.level;
    const equipmentSet = equipmentSetProgress(worn.map((i) => i.itemCode))
      .find((set) => set.active)?.active;
    builds[species] = {
      ...combatStats(species, worn.map((i) => i.bonus), level),
      ...(equipmentSet && { equipmentSet }),
    };
  }
  return { team, builds, openingCleared: current.openingCleared };
}

export interface BattleSnapshot {
  team: Species[];
  builds: TeamBuild;
  /** Initial RNG seed, absent on tickets created before per-battle seeds. */
  seed?: number;
}
