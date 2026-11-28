import { isBattleSpecies, type PetSpecies } from "@gemora/game-core/catalog";
import type { Species } from "@gemora/game-core";
import { OPENING } from "@gemora/game-core/opening";
export const demoMap = "/?preview=campaign&realm=nature&demo=woods";
export const woodsDemoActive = () =>
  import.meta.env.DEV &&
  location.pathname === "/" &&
  new URLSearchParams(location.search).get("preview") === "campaign" &&
  new URLSearchParams(location.search).get("demo") === "woods";
export const woodsEncounters = OPENING;

export function previewTeam(): Species[] {
  const saved = (sessionStorage.getItem("gemora.preview.team") ?? "")
    .split(",")
    .filter(isBattleSpecies);
  return saved.length &&
    saved.length <= 3 &&
    new Set(saved).size === saved.length
    ? saved
    : ["gem", "leafwing"];
}
export function savePreviewTeam(team: PetSpecies[]) {
  sessionStorage.setItem("gemora.preview.team", team.join(","));
}
