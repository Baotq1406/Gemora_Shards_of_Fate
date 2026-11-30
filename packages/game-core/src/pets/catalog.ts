import { SPECIES, type Element, type Species } from "../index.ts";

const collectiblePets = {
  glimwing: { name: "Glimwing", element: "light" },
  ashclaw: { name: "Ashclaw", element: "fire" },
  frostshell: { name: "Frostshell", element: "water" },
  thornpaw: { name: "Thornpaw", element: "nature" },
  duskfox: { name: "Duskfox", element: "dark" },
  auralis: { name: "Auralis", element: "light" },
  noctyra: { name: "Noctyra", element: "dark" },
} as const satisfies Record<string, { name: string; element: Element }>;

export const petCatalog = { ...SPECIES, ...collectiblePets };
export type PetSpecies = keyof typeof petCatalog;
export function isBattleSpecies(species: string): species is Species {
  return Object.prototype.hasOwnProperty.call(SPECIES, species);
}
export function isPetSpecies(species: string): species is PetSpecies {
  return Object.prototype.hasOwnProperty.call(petCatalog, species);
}

export function equippedSpecies(pets: ReadonlyArray<{ species: PetSpecies; slot: number | null }>): Species[] {
  return pets.flatMap(p => p.slot !== null && isBattleSpecies(p.species) ? [p.species] : []);
}
