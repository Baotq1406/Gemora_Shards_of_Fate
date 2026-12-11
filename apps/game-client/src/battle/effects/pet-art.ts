import type { Species } from "@gemora/game-core";

export const PETS: Record<
  Species,
  { art?: string; role: string; slot: number }
> = {
  gem: { art: "crystal", role: "Defensive Fighter", slot: 0 },
  emberhorn: { art: "fire", role: "Attacker", slot: 0 },
  coralfin: { art: "water", role: "Healer", slot: 1 },
  leafwing: { art: "leaf", role: "Guardian", slot: 2 },
  glimwing: { role: "Mana Support", slot: 1 },
  ashclaw: { role: "Reflect Tank", slot: 0 },
  frostshell: { role: "Control Tank", slot: 1 },
  thornpaw: { role: "Sustain Fighter", slot: 2 },
  duskfox: { role: "Finisher", slot: 0 },
  auralis: { role: "Divine Guardian", slot: 2 },
  noctyra: { role: "Assassin", slot: 0 },
};

// Reuse the approved Shrine portraits until a species has battle-specific art.
export function petArt(species: Species, battle = false) {
  if (species === "gem") return "/art/gemora-baby-dragon.webp";
  const { art } = PETS[species];
  if (art)
    return battle
      ? `/art/companions/battle/${art}-still.webp`
      : `/art/companions/${art}-v1.webp`;
  return `/art/companions/shrine/${species === "auralis" ? "auralis-paw-retouch" : species}.webp`;
}
