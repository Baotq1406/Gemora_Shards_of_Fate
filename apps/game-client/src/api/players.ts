import type { AuthResponse, PlayerIdentity } from "@gemora/shared-types";
import type {
  Element,
  EquipmentBonus,
  Species,
  TeamBuild,
} from "@gemora/game-core";
import type { PetSpecies } from "@gemora/game-core/catalog";
import type {
  CampaignProgress,
  OpeningMove,
  WoodsReceipt,
} from "@gemora/game-core/opening";
import {
  shrineVersion,
  type DismantleSelection,
  type SummonPayment,
} from "@gemora/game-core/economy";
export interface GearItem {
  level?: number;
  baseBonus?: EquipmentBonus;
  id: string;
  name: string;
  itemCode: string;
  equipSlot: number | null;
  equippedSpecies: string | null;
  bonus: EquipmentBonus;
}
export interface Roster {
  pets: {
    species: PetSpecies;
    name: string;
    element: Element;
    level: number;
    exp?: number;
    levelCap?: number;
    slot: number | null;
  }[];
  openingCleared: number;
  campaignProgress?: CampaignProgress[];
  pendingCampaignRewards?: number;
}
import { request } from "./http";
export interface Economy {
  balances: { GOLD: number };
  checkIn: {
    gameDate: string;
    nextResetAt: string;
    serverTime: string;
    claimedDays: number;
    canClaim: boolean;
    rewards: { eggs: number; gold: number }[];
  };
  inventory: { itemCode: string; quantity: number; item: { name: string } }[];
  banner: {
    pool: string;
    version: string;
    pullsSince4Plus: number;
    pullsSince5: number;
    fiveWithin: number;
  };
}
export interface PlayerMail {
  id: string;
  subject: string;
  createdAt: string;
  expiresAt: string | null;
  readAt: string | null;
  claimedAt: string | null;
  attachments: {
    currencyCode: keyof Economy["balances"] | null;
    itemCode: string | null;
    species: PetSpecies | null;
    quantity: number;
  }[];
}

export interface SummonPull {
  stars: 3 | 4 | 5;
  itemCode: string | null;
  species: PetSpecies | null;
  duplicate: boolean;
  shardsGranted: number;
}

export interface SummonBatch {
  id: string;
  createdAt: string;
  pulls: SummonPull[];
}

export interface SummonHistory {
  batches: SummonBatch[];
  nextCursor: string | null;
}
const economy = "/players/me/economy";
export const players = {
  create: (playerName: string, avatarKey: string) =>
    request<AuthResponse>("/players/me/onboarding", { playerName, avatarKey }),
  home: () =>
    request<{ player: PlayerIdentity; roster: Roster; economy: Economy }>(
      "/players/me/home",
    ),
  inventory: () =>
    request<{
      equipment: { capacity: number; used: number; entries: GearItem[] };
      items: { capacity: number; used: number; entries: Economy["inventory"] };
    }>("/players/me/inventory"),
  growPet: (
    species: PetSpecies,
    requestKey: string,
    quantities: number[] | number,
  ) =>
    request<Roster>(
      `/players/me/pets/${species}/${typeof quantities === "number" ? "ascend" : "feed"}`,
      typeof quantities === "number"
        ? { requestKey, cap: quantities }
        : { requestKey, quantities },
    ),
  wornEquipment: () => request<GearItem[]>("/players/me/equipment?scope=worn"),
  equipment: () => request<GearItem[]>("/players/me/equipment"),
  equip: (
    species: Species,
    slot: number,
    itemId: string | null,
    expected?: {
      targetId: string | null;
      fromPet: string | null;
      fromSlot: number | null;
    },
  ) =>
    request<GearItem[]>("/players/me/equipment", {
      species,
      slot,
      itemId,
      expected,
    }),
  startOpening: (stage: number) =>
    request<{
      battleId: string;
      rules?: number;
      seed: number;
      team: Species[];
      builds: TeamBuild;
    }>("/players/me/opening/start", { stage }),
  completeOpening: (stage: number, moves: OpeningMove[], battleId?: string) =>
    request<
      Roster & {
        reward?: "leafwing";
        scalesGranted?: number;
        victory?: WoodsReceipt;
      }
    >("/players/me/opening/complete", {
      stage,
      moves,
      battleId,
    }),
  claimOpeningRewards: () =>
    request<{ claimed: number; pending: number }>(
      "/players/me/opening/claim-pending",
      {},
    ),
  avatar: (avatarKey: string) =>
    request<{ player: PlayerIdentity }>("/players/me/avatar", { avatarKey }),
  saveTeam: (
    species: PetSpecies[],
    gear?: {
      id: string;
      fromPet: string | null;
      fromSlot: number | null;
      pet: string | null;
      slot: number | null;
    }[],
  ) => request<Roster>("/players/me/team", { species, gear }),
  mail: (after?: string) =>
    request<PlayerMail[]>(
      `${economy}/mail${after ? `?after=${encodeURIComponent(after)}` : ""}`,
    ),
  mailStatus: () => request<{ hasUpdates: boolean }>(`${economy}/mail/status`),
  claimCheckIn: (gameDate: string) =>
    request<Economy>(`${economy}/check-in/claim`, { gameDate }),
  readMail: (ids: string[]) =>
    request<{ hasUpdates: boolean }>(`${economy}/mail/read`, { ids }),
  claimMail: (id: string) =>
    request<unknown>(`${economy}/mail/${encodeURIComponent(id)}/claim`, {}),
  enhance: (itemId: string, level: number) =>
    request<unknown>(`${economy}/forge/enhance`, { itemId, level }),
  dismantle: (itemId: string) =>
    request<unknown>(`${economy}/forge/dismantle`, { itemId }),
  dismantleBatch: (requestKey: string, items: DismantleSelection[]) =>
    request<{ entries: { itemCode: string | null; delta: number }[] }>(
      `${economy}/forge/dismantle-batch`,
      { requestKey, items },
    ),
  summon: (
    count: 1 | 10,
    requestKey: string,
    payment: SummonPayment = "eggs",
  ) =>
    request<SummonBatch>(`${economy}/summon`, {
      bannerVersion: shrineVersion,
      count,
      requestKey,
      ...(payment === "tickets" ? { payment } : {}),
    }),
  summonHistory: (after?: string) =>
    request<SummonHistory>(
      `${economy}/summon/history${after ? `?after=${encodeURIComponent(after)}` : ""}`,
    ),
  exchange: (itemCode: string, quantity: number, requestKey: string) =>
    request<unknown>(`${economy}/exchange`, { itemCode, quantity, requestKey }),
};
