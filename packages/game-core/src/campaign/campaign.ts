import type { Enemy, Element } from "../index.ts";
export type StoryEncounter = {
  realm: "nature";
  stage: number;
  kit?: Enemy["kit"];
  title: string;
  enemy: string;
  sprite: string;
  element: Element;
  hp: number;
  atk: number;
  seed: number;
  speed?: number;
  startingMana?: number;
  startingRage?: number;
  hint: string;
  pattern?: Enemy["pattern"];
  executeImmune?: boolean;
  matchAI?: Enemy["matchAI"];
};
export const originalSkillEncounters: StoryEncounter[] = [
  {
    realm: "nature",
    stage: 1,
    title: "First footprints",
    enemy: "Sprout Drake",
    matchAI: "B",
    element: "nature",
    hint: "Match swords to attack. Use shields before Petal Gust.",
    sprite: "sprout-drake",
    kit: "sprout",
    hp: 340,
    atk: 36,
    speed: 88,
    seed: 17011,
  },
  {
    realm: "nature",
    stage: 2,
    matchAI: "B",
    title: "Mossy clearing",
    enemy: "Brookbell Frog",
    element: "water",
    hint: "Leafwing resists Water. Strike before the frog heals.",
    sprite: "brookbell-frog",
    kit: "brookbell",
    hp: 425,
    atk: 41,
    speed: 96,
    seed: 19073,
  },
  {
    realm: "nature",
    stage: 3,
    matchAI: "B",
    title: "Rootbridge crossing",
    enemy: "Rootbridge Beetle",
    element: "nature",
    hint: "Its shell lasts one turn. Charge Mana while it holds.",
    sprite: "rootbridge-beetle",
    kit: "beetle",
    hp: 480,
    atk: 45,
    speed: 84,
    seed: 21135,
  },
  {
    realm: "nature",
    stage: 4,
    matchAI: "B",
    title: "The grove guardian",
    enemy: "Groveheart Stag",
    element: "nature",
    hint: "Save your strongest move for a gap in the antler shield.",
    sprite: "groveheart-stag",
    kit: "stag",
    hp: 640,
    atk: 53,
    speed: 98,
    seed: 23197,
  },
  {
    realm: "nature",
    stage: 5,
    title: "Crystal creek",
    enemy: "Mossback",
    matchAI: "C",
    element: "nature",
    hint: "Block the bite with a shield to stop Mossback healing.",
    sprite: "mossback",
    kit: "mossback",
    hp: 540,
    atk: 49,
    speed: 86,
    seed: 25259,
  },
  {
    realm: "nature",
    stage: 6,
    matchAI: "C",
    title: "A rustle in the leaves",
    enemy: "Lanternwing Moth",
    element: "nature",
    hint: "Chill reduces Mana from gems. Collect Rage while chilled.",
    sprite: "lanternwing-moth",
    kit: "moth",
    hp: 560,
    atk: 53,
    speed: 108,
    seed: 27321,
  },
  {
    realm: "nature",
    stage: 7,
    matchAI: "C",
    title: "Wildwood trail",
    enemy: "Acorncap",
    element: "nature",
    hint: "Heal or switch before your pet falls below 40% HP.",
    sprite: "acorncap",
    kit: "acorncap",
    hp: 625,
    atk: 55,
    speed: 99,
    seed: 29383,
  },
  {
    realm: "nature",
    stage: 8,
    matchAI: "C",
    title: "Keeper of the roots",
    enemy: "Briartusk Boar",
    element: "nature",
    hint: "Build a shield or switch to a healthy pet before Stampede.",
    sprite: "briartusk-boar",
    kit: "boar",
    hp: 790,
    atk: 63,
    speed: 103,
    seed: 31445,
  },
  {
    realm: "nature",
    stage: 9,
    matchAI: "C",
    title: "The ancient hollow",
    enemy: "Hollow Owl",
    element: "nature",
    hint: "Charge Rage through Winter Cry and wait out Dusk Veil.",
    sprite: "hollow-owl",
    kit: "owl",
    hp: 735,
    atk: 61,
    speed: 112,
    seed: 33507,
  },
  {
    realm: "nature",
    stage: 10,
    matchAI: "C",
    title: "Elderbloom’s nest",
    enemy: "Elderbloom",
    executeImmune: true,
    element: "nature",
    hint: "Block Wild Bloom to deny healing. Elderbloom is immune to execution.",
    sprite: "elderbloom-bound",
    kit: "elderbloom",
    hp: 970,
    atk: 70,
    speed: 106,
    seed: 35569,
  },
];

/** Version 5 assumes a full party with early 3-star equipment in the back half.
 * Initial charge is visible in the HUD and must stay below cast thresholds. */
type WoodsTuning = Partial<
  Pick<StoryEncounter, "hp" | "atk" | "startingMana" | "startingRage">
>;
const woodsBalance: readonly WoodsTuning[] = [
  {},
  {},
  { hp: 530, atk: 51, startingMana: 24 },
  { hp: 730, atk: 69, startingMana: 26, startingRage: 24 },
  { hp: 690, atk: 66, startingMana: 24, startingRage: 16 },
  { hp: 730, atk: 69, startingMana: 24, startingRage: 20 },
  { hp: 800, atk: 77, startingMana: 26, startingRage: 24 },
  { hp: 1060, atk: 110, startingMana: 28, startingRage: 48 },
  { hp: 990, atk: 98, startingMana: 26, startingRage: 40 },
  { hp: 1260, atk: 128, startingMana: 30, startingRage: 58 },
];

export const campaignEncounters = originalSkillEncounters.map(
  (encounter, index) => ({
    ...encounter,
    ...woodsBalance[index],
  }),
);

// Tickets issued before enemy kits used fixed stats and a three-turn pattern.
// Keep the original initiative formula and the absence of initial MP/Rage.
const legacyStats: Pick<StoryEncounter, "hp" | "atk" | "pattern">[] = [
  { hp: 320, atk: 35 },
  { hp: 480, atk: 48 },
  { hp: 460, atk: 44 },
  { hp: 650, atk: 54, pattern: "shield" },
  { hp: 520, atk: 48 },
  { hp: 570, atk: 52 },
  { hp: 630, atk: 55 },
  { hp: 820, atk: 65, pattern: "heavy" },
  { hp: 740, atk: 62, pattern: "shield" },
  { hp: 1050, atk: 76, pattern: "shield" },
];
export function legacyEncounter(encounter: StoryEncounter): StoryEncounter {
  return {
    ...encounter,
    ...legacyStats[encounter.stage - 1],
    hint: "Match swords to attack and shields to block damage.",
    speed: undefined,
    kit: undefined,
  };
}
