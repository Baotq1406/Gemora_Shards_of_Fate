import type { Element } from "../combat/elements.ts";
import type { PetStatGrowth } from "./growth.ts";

type PetDefinition = {
  name: string;
  element: Element;
  maxHp: number;
  atk: number;
  speed: number;
  critRateBp?: number;
  critDamageBp?: number;
  growth: PetStatGrowth;
};

// Retained for the original loadouts and v1/v2 skill resolver.
const legacySpecies = {
  gem: {
    name: "Gem",
    growth: {
      hpRateBp: 205,
      atkRateBp: 250,
      speedTenths: 1,
      critRateBp: 10,
      critDamageBp: 25,
      dodgeRateBp: 5,
    },
    element: "normal",
    maxHp: 1000,
    atk: 115,
    speed: 100,
    skillType: "damage",
  },
  emberhorn: {
    name: "Emberhorn",
    growth: {
      hpRateBp: 185,
      atkRateBp: 265,
      speedTenths: 1,
      critRateBp: 12,
      critDamageBp: 32,
      dodgeRateBp: 4,
    },
    element: "fire",
    maxHp: 1000,
    atk: 130,
    speed: 104,
    skillType: "damage",
  },
  coralfin: {
    name: "Coralfin",
    growth: {
      hpRateBp: 220,
      atkRateBp: 220,
      speedTenths: 1,
      critRateBp: 6,
      critDamageBp: 16,
      dodgeRateBp: 7,
    },
    element: "water",
    maxHp: 1060,
    atk: 96,
    speed: 97,
    skillType: "heal",
  },
  leafwing: {
    name: "Leafwing",
    growth: {
      hpRateBp: 230,
      atkRateBp: 210,
      speedTenths: 1,
      critRateBp: 5,
      critDamageBp: 15,
      dodgeRateBp: 4,
    },
    element: "nature",
    maxHp: 1200,
    atk: 95,
    speed: 90,
    skillType: "shield",
  },
} as const satisfies Record<
  string,
  PetDefinition & { skillType: "damage" | "heal" | "shield" }
>;

export type LegacySpecies = keyof typeof legacySpecies;

const collectiblePets = {
  glimwing: {
    name: "Glimwing",
    growth: {
      hpRateBp: 195,
      atkRateBp: 215,
      speedTenths: 3,
      critRateBp: 6,
      critDamageBp: 16,
      dodgeRateBp: 10,
    },
    element: "light",
    maxHp: 1000,
    atk: 88,
    speed: 112,
  },
  ashclaw: {
    name: "Ashclaw",
    growth: {
      hpRateBp: 225,
      atkRateBp: 235,
      speedTenths: 1,
      critRateBp: 7,
      critDamageBp: 20,
      dodgeRateBp: 2,
    },
    element: "fire",
    maxHp: 1300,
    atk: 102,
    speed: 88,
  },
  frostshell: {
    name: "Frostshell",
    growth: {
      hpRateBp: 230,
      atkRateBp: 220,
      speedTenths: 1,
      critRateBp: 6,
      critDamageBp: 18,
      dodgeRateBp: 2,
    },
    element: "water",
    maxHp: 1320,
    atk: 96,
    speed: 86,
  },
  thornpaw: {
    name: "Thornpaw",
    growth: {
      hpRateBp: 205,
      atkRateBp: 255,
      speedTenths: 1,
      critRateBp: 11,
      critDamageBp: 26,
      dodgeRateBp: 6,
    },
    element: "nature",
    maxHp: 1120,
    atk: 115,
    speed: 98,
    critRateBp: 600,
  },
  duskfox: {
    name: "Duskfox",
    growth: {
      hpRateBp: 175,
      atkRateBp: 255,
      speedTenths: 2,
      critRateBp: 14,
      critDamageBp: 34,
      dodgeRateBp: 9,
    },
    element: "dark",
    maxHp: 940,
    atk: 134,
    speed: 110,
    critRateBp: 800,
  },
  auralis: {
    name: "Auralis",
    growth: {
      hpRateBp: 220,
      atkRateBp: 220,
      speedTenths: 2,
      critRateBp: 6,
      critDamageBp: 18,
      dodgeRateBp: 6,
    },
    element: "light",
    maxHp: 1220,
    atk: 98,
    speed: 100,
  },
  noctyra: {
    name: "Noctyra",
    growth: {
      hpRateBp: 170,
      atkRateBp: 255,
      speedTenths: 2,
      critRateBp: 13,
      critDamageBp: 32,
      dodgeRateBp: 8,
    },
    element: "dark",
    maxHp: 920,
    atk: 136,
    speed: 115,
    critRateBp: 1200,
    critDamageBp: 15500,
  },
} as const satisfies Record<string, PetDefinition>;

export const SPECIES: Record<
  LegacySpecies | keyof typeof collectiblePets,
  PetDefinition
> = {
  ...legacySpecies,
  ...collectiblePets,
};
export const petCatalog = SPECIES;
export type Species = keyof typeof SPECIES;
export type PetSpecies = Species;

export function isLegacySpecies(species: Species): species is LegacySpecies {
  return Object.prototype.hasOwnProperty.call(legacySpecies, species);
}

export function legacySkillType(species: LegacySpecies) {
  return legacySpecies[species].skillType;
}

export function isBattleSpecies(species: string): species is Species {
  return Object.prototype.hasOwnProperty.call(SPECIES, species);
}
export function isPetSpecies(species: string): species is PetSpecies {
  return Object.prototype.hasOwnProperty.call(petCatalog, species);
}

export function equippedSpecies(
  pets: ReadonlyArray<{ species: PetSpecies; slot: number | null }>,
): Species[] {
  return pets.flatMap((p) =>
    p.slot !== null && isBattleSpecies(p.species) ? [p.species] : [],
  );
}
