import type { AuthResponse, PlayerIdentity } from "@gemora/shared-types";
import type { Species, Element } from "@gemora/game-core";
import type { OpeningMove } from "@gemora/game-core/opening";
export interface Roster {
  pets: {
    species: Species;
    name: string;
    element: Element;
    level: number;
    slot: number | null;
  }[];
  openingCleared: number;
}
import { request } from "./http";
export const players = {
  create: (playerName: string, avatarKey: string) =>
    request<AuthResponse>("/players/me/onboarding", { playerName, avatarKey }),
  home: () =>
    request<{ player: PlayerIdentity; roster: Roster }>("/players/me/home"),
  completeOpening: (stage: number, moves: OpeningMove[]) =>
    request<Roster>("/players/me/opening/complete", { stage, moves }),
  avatar: (avatarKey: string) =>
    request<{ player: PlayerIdentity }>("/players/me/avatar", { avatarKey }),
};
