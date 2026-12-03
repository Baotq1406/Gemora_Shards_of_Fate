/**
 * Wire contracts for account lookup. userId always identifies User, including
 * accounts with no PlayerProfile. Dates are ISO 8601 UTC strings.
 * These DTOs describe persisted data only. Reading them must never grant assets.
 */
export type CharacterState = "READY" | "NEEDS_PROFILE";
export type AccountStatus = "ACTIVE" | "LOCKED";

export interface AdminPlayersQuery {
  q?: string;
  status?: AccountStatus;
  character?: CharacterState;
  cursor?: string;
}

export interface AdminPlayerListItem {
  userId: string;
  maskedEmail: string;
  status: AccountStatus;
  createdAt: string;
  characterState: CharacterState;
  playerName: string | null;
}

export interface AdminPlayersResponse {
  items: AdminPlayerListItem[];
  nextCursor: string | null;
}

export interface AdminPlayerProfileResponse {
  account: {
    userId: string;
    email: string;
    status: AccountStatus;
    createdAt: string;
    updatedAt: string;
    characterState: CharacterState;
  };
  character: {
    profileId: string;
    playerName: string;
    avatarKey: string;
    onboardingCompletedAt: string;
    openingCleared: number;
    pets: Array<{ species: string; level: number; slot: number | null }>;
    equipment: Array<{
      id: string;
      itemCode: string;
      name: string;
      equippedSpecies: string | null;
      equipSlot: number | null;
    }>;
    // A missing wallet differs from a stored zero. Eggs belong to inventory.
    wallets: Array<{ currencyCode: "GOLD"; balance: number | null }>;
    gachaEggs: number;
  } | null;
}
