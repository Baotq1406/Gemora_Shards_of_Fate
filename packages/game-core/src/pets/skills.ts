export const SPECIES_SKILLS = {
  gem: {
    normal: {
      name: "Crystal Guard",
      guard: 50,
      nextAttackMultiplier: 1.35,
      description: "Gain 50 shield and empower Gem's next basic attack by 35%. Both persist through turns and switching. Recasting refreshes them without stacking; shield is consumed by damage.",
    },
    ultimate: {
      name: "Crystal Rush",
      power: 3.2,
      description: "Deal 320% ATK to the selected target.",
    },
  },
  emberhorn: {
    normal: {
      name: "Fire Breath",
      power: 1.8,
      description: "Deal 180% ATK to the selected target.",
    },
    ultimate: {
      name: "Inferno Roar",
      power: 3.6,
      description: "Deal 360% ATK to the selected target.",
    },
  },
  coralfin: {
    normal: {
      name: "Healing Wave",
      power: 0.12,
      description: "Restore 12% max HP to every living pet.",
    },
    ultimate: {
      name: "Tidal Renewal",
      power: 0.24,
      description: "Restore 24% max HP to every living pet.",
    },
  },
  leafwing: {
    normal: {
      name: "Leaf Ward",
      power: 0.12,
      description: "Grant every living pet a shield equal to 12% max HP.",
    },
    ultimate: {
      name: "Verdant Aegis",
      power: 0.24,
      description: "Grant every living pet a shield equal to 24% max HP.",
    },
  },
} as const;
// Original practice API indexed the three training pets by their element.
export const PET_SKILLS = {
  fire: SPECIES_SKILLS.emberhorn,
  water: SPECIES_SKILLS.coralfin,
  nature: SPECIES_SKILLS.leafwing,
};
