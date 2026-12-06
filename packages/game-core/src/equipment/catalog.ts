import type { EquipmentBonus } from "../pets/stats.ts";

export const equipmentPieceTypes = ["crest", "collar", "bracer"] as const;
export type EquipmentPieceType = (typeof equipmentPieceTypes)[number];
export type EquipmentStars = 3 | 4 | 5;

export const equipmentEffects = {
  TIDEGUARD: {
    minGuard: 3,
    hpPercent: 3,
    description:
      "Collect at least 3 Shield in one move to gain a temporary shield equal to 3% of max HP.",
  },
  VERDANT_SENTINEL: {
    hpThreshold: 50,
    reduction: 15,
    description:
      "At 50% HP or below, take 15% less damage from the first enemy hit that qualifies each enemy phase.",
  },
  HONEYBLOOM: {
    hpPercent: 4,
    description:
      "After restoring HP, heal the living ally with the lowest HP percentage for 4% of their max HP, once per turn.",
  },
  FROSTFIN: {
    attackPercent: 12,
    description:
      "A match that collects both Swords and Mana deals 12% more Sword damage.",
  },
  PRISM_WARDEN: {
    hpPercent: 6,
    mana: 6,
    cooldown: 3,
    description:
      "After using a regular skill, gain a temporary shield equal to 6% of max HP and grant 6 Mana to the living teammate with the least Mana. Recharges in 3 turns.",
  },
  ECLIPSE_REGENT: {
    hpThreshold: 40,
    attackPercent: 24,
    description:
      "The first hit on a target at 40% HP or below each turn deals 24% more damage.",
  },
  SUNFORGE_SOVEREIGN: {
    attackPercent: 18,
    duration: 1,
    description:
      "After using a regular skill, deal 18% more Sword damage on your next Sword attack through the end of the following turn.",
  },
} as const;
export type EquipmentEffect = keyof typeof equipmentEffects;

type SetDefinition = {
  code: string;
  name: string;
  stars: EquipmentStars;
  effect?: EquipmentEffect;
  pieces: Record<EquipmentPieceType, Partial<EquipmentBonus>>;
};

export const equipmentSets: readonly SetDefinition[] = [
  {
    code: "COPPERTRAIL",
    name: "Coppertrail",
    stars: 3,
    pieces: {
      crest: { atkFlat: 10 },
      collar: { hpFlat: 75 },
      bracer: { atkFlat: 6, critRateBp: 100 },
    },
  },
  {
    code: "SKYHIDE",
    name: "Skyhide",
    stars: 3,
    pieces: {
      crest: { speedFlat: 4 },
      collar: { hpFlat: 65 },
      bracer: { atkFlat: 5, dodgeRateBp: 100 },
    },
  },
  {
    code: "BUDSCOUT",
    name: "Budscout",
    stars: 3,
    pieces: {
      crest: { atkFlat: 6, hpFlat: 25 },
      collar: { hpFlat: 95 },
      bracer: { atkFlat: 5, hpFlat: 45 },
    },
  },
  {
    code: "SHELLSKIP",
    name: "Shellskip",
    stars: 3,
    pieces: {
      crest: { hpFlat: 45, dodgeRateBp: 100 },
      collar: { hpFlat: 95 },
      bracer: { hpFlat: 25, speedFlat: 3 },
    },
  },
  {
    code: "CINDERPATCH",
    name: "Cinderpatch",
    stars: 3,
    pieces: {
      crest: { atkFlat: 10 },
      collar: { hpFlat: 40, critRateBp: 100 },
      bracer: { atkFlat: 8, critDamageBp: 400 },
    },
  },
  {
    code: "CLOUDTUFT",
    name: "Cloudtuft",
    stars: 3,
    pieces: {
      crest: { hpFlat: 30, speedFlat: 3 },
      collar: { hpFlat: 80 },
      bracer: { speedFlat: 3, dodgeRateBp: 100 },
    },
  },
  {
    code: "TIDEGUARD",
    name: "Tideguard",
    stars: 4,
    effect: "TIDEGUARD",
    pieces: {
      crest: { atkFlat: 8, hpFlat: 45 },
      collar: { hpFlat: 135 },
      bracer: { speedFlat: 5, dodgeRateBp: 150 },
    },
  },
  {
    code: "VERDANT_SENTINEL",
    name: "Verdant Sentinel",
    stars: 4,
    effect: "VERDANT_SENTINEL",
    pieces: {
      crest: { atkFlat: 8, hpFlat: 65 },
      collar: { hpFlat: 155 },
      bracer: { hpFlat: 60, speedFlat: 3 },
    },
  },
  {
    code: "HONEYBLOOM",
    name: "Honeybloom",
    stars: 4,
    effect: "HONEYBLOOM",
    pieces: {
      crest: { atkFlat: 8, hpFlat: 45 },
      collar: { hpFlat: 125 },
      bracer: { hpFlat: 65, speedFlat: 4 },
    },
  },
  {
    code: "FROSTFIN",
    name: "Frostfin",
    stars: 4,
    effect: "FROSTFIN",
    pieces: {
      crest: { atkFlat: 15, critRateBp: 300 },
      collar: { hpFlat: 105, speedFlat: 3 },
      bracer: { atkFlat: 14, critDamageBp: 800 },
    },
  },
  {
    code: "PRISM_WARDEN",
    name: "Prism Warden",
    stars: 5,
    effect: "PRISM_WARDEN",
    pieces: {
      crest: { atkFlat: 14, hpFlat: 90 },
      collar: { hpFlat: 205, speedFlat: 4 },
      bracer: { atkFlat: 10, hpFlat: 110 },
    },
  },
  {
    code: "ECLIPSE_REGENT",
    name: "Eclipse Regent",
    stars: 5,
    effect: "ECLIPSE_REGENT",
    pieces: {
      crest: { atkFlat: 18, critRateBp: 600 },
      collar: { hpFlat: 185, speedFlat: 3 },
      bracer: { atkFlat: 17, critDamageBp: 1600 },
    },
  },
  {
    code: "SUNFORGE_SOVEREIGN",
    name: "Sunforge Sovereign",
    stars: 5,
    effect: "SUNFORGE_SOVEREIGN",
    pieces: {
      crest: { atkFlat: 22, critRateBp: 400 },
      collar: { atkFlat: 8, hpFlat: 160 },
      bracer: { atkFlat: 22, critDamageBp: 1200 },
    },
  },
];

const emptyBonus: EquipmentBonus = {
  atkFlat: 0,
  hpFlat: 0,
  speedFlat: 0,
  critRateBp: 0,
  critDamageBp: 0,
  dodgeRateBp: 0,
};

type GearDefinition = {
  code: string;
  name: string;
  stars: EquipmentStars;
  bonus: EquipmentBonus;
  set?: SetDefinition;
  piece?: EquipmentPieceType;
};

const legacyGear = {
  FANG_CHARM: {
    name: "Fang Charm",
    stars: 4,
    bonus: { atkFlat: 20, critRateBp: 500 },
  },
  WIND_FEATHER: {
    name: "Wind Feather",
    stars: 3,
    bonus: { speedFlat: 12, dodgeRateBp: 300 },
  },
  RUBY_LENS: { name: "Ruby Lens", stars: 4, bonus: { critDamageBp: 2500 } },
  VITAL_SEED: { name: "Vital Seed", stars: 3, bonus: { hpFlat: 160 } },
  PRISM_RELIC: {
    name: "Prism Relic",
    stars: 5,
    bonus: { atkFlat: 20, hpFlat: 160 },
  },
} as const;

export const equipmentCatalog: readonly GearDefinition[] = [
  ...Object.entries(legacyGear).map(([code, gear]) => ({
    ...gear,
    code,
    bonus: { ...emptyBonus, ...gear.bonus },
  })),
  ...equipmentSets.flatMap((set) =>
    equipmentPieceTypes.map((piece) => ({
      code: set.code + "_" + piece.toUpperCase(),
      name: set.name + " " + piece[0].toUpperCase() + piece.slice(1),
      stars: set.stars,
      bonus: { ...emptyBonus, ...set.pieces[piece] },
      set,
      piece,
    })),
  ),
];
const byCode = new Map(equipmentCatalog.map((gear) => [gear.code, gear]));

export const equipmentDefinition = (code: string) =>
  byCode.get(code.toUpperCase().replace(/ /g, "_"));

export function equipmentSetProgress(codes: Iterable<string>) {
  const worn = new Map<SetDefinition, Set<EquipmentPieceType>>();
  for (const code of codes) {
    const gear = equipmentDefinition(code);
    if (!gear?.set || !gear.piece) continue;
    const pieces = worn.get(gear.set) ?? new Set();
    pieces.add(gear.piece);
    worn.set(gear.set, pieces);
  }
  return Array.from(worn, ([set, pieces]) => ({
    set,
    pieces,
    active: pieces.size === equipmentPieceTypes.length ? set.effect : undefined,
  }));
}
