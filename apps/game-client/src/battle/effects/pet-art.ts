import type { Species } from "@gemora/game-core";
export const PETS = {
  gem: { art: "crystal", role: "Normal", slot: 0 },
  emberhorn: { art: "fire", role: "Attacker", slot: 0 },
  coralfin: { art: "water", role: "Healer", slot: 1 },
  leafwing: { art: "leaf", role: "Guardian", slot: 2 },
} as const;
export const petArt = (species: Species) =>
  species === "gem"
    ? "/art/gemora-baby-dragon.webp"
    : `/art/companions/${PETS[species].art}-v1.webp`;
