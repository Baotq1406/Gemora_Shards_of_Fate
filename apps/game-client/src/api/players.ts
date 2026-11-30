import type { AuthResponse, PlayerIdentity } from "@gemora/shared-types";
import type {
  Element,
  EquipmentBonus,
  Species,
  TeamBuild,
} from "@gemora/game-core";
import type { PetSpecies } from "@gemora/game-core/catalog";
import type { OpeningMove } from "@gemora/game-core/opening";
export interface GearItem {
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
    slot: number | null;
  }[];
  openingCleared: number;
}
import { request } from "./http";
export interface Economy {
  balances: { PRISM_STONE: number; GOLD: number };
  inventory: { itemCode: string; quantity: number; item: { name: string } }[];
  banner: {
    pool: string;
    version: string;
    pullsSince4Plus: number;
    pullsSince5: number;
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
const economy = "/players/me/economy";
export const players = {
  create: (playerName: string, avatarKey: string) =>
    request<AuthResponse>("/players/me/onboarding", { playerName, avatarKey }),
  home: () =>
    request<{ player: PlayerIdentity; roster: Roster; economy: Economy }>(
      "/players/me/home",
    ),
  wornEquipment: () => request<GearItem[]>("/players/me/equipment?scope=worn"),
  equipment: () => request<GearItem[]>("/players/me/equipment"),
  equip: (species: Species, slot: number, itemId: string | null) =>
    request<GearItem[]>("/players/me/equipment", { species, slot, itemId }),
  startOpening: (stage: number) =>
    request<{ battleId: string; team: Species[]; builds: TeamBuild }>(
      "/players/me/opening/start",
      { stage },
    ),
  completeOpening: (stage: number, moves: OpeningMove[], battleId?: string) =>
    request<Roster & { reward?: "leafwing" }>("/players/me/opening/complete", {
      stage,
      moves,
      battleId,
    }),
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
  readMail: (ids: string[]) =>
    request<{ hasUpdates: boolean }>(`${economy}/mail/read`, { ids }),
  claimMail: (id: string) =>
    request<unknown>(`${economy}/mail/${encodeURIComponent(id)}/claim`, {}),
  exchangeOffers: () =>
    request<{ species: PetSpecies; price: number }[]>(`${economy}/exchange`),
  exchange: (species: PetSpecies, requestKey: string) =>
    request<unknown>(`${economy}/exchange`, { species, requestKey }),
};
