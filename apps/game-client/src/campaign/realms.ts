import { OPENING } from "@gemora/game-core/opening";
export interface Realm {
  id: string;
  name: string;
  element: string;
  color: string;
  description: string;
  dragon: string;
  boss: string;
  challenges: string[];
  enemies?: { name: string; sprite: string }[];
  previewCleared: number;
  island: { x: number; y: number; size: number; shape: string };
}
// Presentation fixtures only. No sample progress is saved to a player account.
export const realms: Realm[] = [
  {
    id: "nature",
    name: "Whispering Woods",
    element: "Nature",
    color: "#6da744",
    description:
      "Follow little footprints into an ancient forest. A crystal guardian sleeps beneath the roots.",
    dragon: "Sprout Drake",
    boss: "Elderbloom",
    previewCleared: 3,
    island: {
      x: 20,
      y: 65,
      size: 34,
      shape: "8,32 22,15 48,2 76,14 94,38 93,67 69,91 45,98 17,79 4,54",
    },
    challenges: OPENING.map((foe) => foe.title),
    enemies: OPENING.map((foe) => ({ name: foe.enemy, sprite: foe.sprite })),
  },
  {
    id: "water",
    name: "Tideglass Isles",
    element: "Water",
    color: "#32b3cc",
    description:
      "Cross sparkling lagoons and coral bridges. Follow the tide to the sea dragon’s hidden sanctuary.",
    dragon: "Coralfin drake",
    boss: "Tidecrown",
    previewCleared: 0,
    island: {
      x: 29,
      y: 26,
      size: 29,
      shape: "15,21 42,3 73,12 91,35 98,58 82,80 49,97 18,82 3,51",
    },
    challenges: [
      "Pearlshore landing",
      "The little lagoon",
      "Coral crossing",
      "Guardian of the tide",
      "Waterfall whispers",
      "Moonpool shallows",
      "The sapphire stream",
      "Keeper of the reef",
      "Beyond the falls",
      "Tidecrown’s cavern",
    ],
  },
  {
    id: "fire",
    name: "Emberfall Peaks",
    element: "Fire",
    color: "#e7793c",
    description:
      "A warm wind carries tiny embers through the peaks. Brave the stone bridges to reach the volcanic den.",
    dragon: "Emberhorn drake",
    boss: "Cindermaw",
    previewCleared: 0,
    island: {
      x: 51,
      y: 49,
      size: 32,
      shape: "35,5 63,3 75,29 94,51 96,71 67,88 48,97 22,83 4,57 17,32",
    },
    challenges: [
      "Warmstone trail",
      "Ember meadow",
      "Basalt crossing",
      "The cinder sentinel",
      "Amber crystal pass",
      "Ashwing ridge",
      "The glowing gorge",
      "Keeper of the caldera",
      "Heart of the volcano",
      "Cindermaw’s den",
    ],
  },
  {
    id: "light",
    name: "Dawnspire Sanctuary",
    element: "Light",
    color: "#d5ad38",
    description:
      "Golden bridges weave between the clouds. A radiant dragon watches over the first light of morning.",
    dragon: "Suncrest drake",
    boss: "Solara",
    previewCleared: 0,
    island: {
      x: 80,
      y: 25,
      size: 31,
      shape: "28,15 53,2 71,17 91,26 99,59 80,84 46,97 17,79 2,57 9,30",
    },
    challenges: [
      "Cloudstep arrival",
      "Golden gardens",
      "The luminous bridge",
      "Sentinel of dawn",
      "Crystal sun terrace",
      "A sky full of wings",
      "The ivory ascent",
      "Keeper of the halo",
      "At the gates of sunrise",
      "Solara’s sanctuary",
    ],
  },
  {
    id: "dark",
    name: "Moonveil Hollow",
    element: "Dark",
    color: "#a279da",
    description:
      "Follow glowing mushrooms beneath a violet moon. Something magnificent stirs inside the crescent cavern.",
    dragon: "Moonshade drake",
    boss: "Nyxwing",
    previewCleared: 0,
    island: {
      x: 81,
      y: 68,
      size: 33,
      shape: "14,20 42,6 77,4 94,30 96,61 74,84 49,96 20,83 4,56",
    },
    challenges: [
      "Twilight footprints",
      "The glowing grove",
      "Moonmirror crossing",
      "The dusk guardian",
      "Violet crystal trail",
      "Whispers in the hollow",
      "Crescent bridge",
      "Keeper of the eclipse",
      "Beneath the silver moon",
      "Nyxwing’s lair",
    ],
  },
];
export const regionCleared = (index: number, cleared?: number) =>
  cleared === undefined
    ? realms[index].previewCleared
    : index === 0
      ? Math.min(cleared, 10)
      : 0;
export const regionOpen = (index: number, cleared?: number) =>
  cleared !== undefined
    ? index === 0
    : index === 0 || realms[index - 1].previewCleared === 10;
export function challengeStatus(
  realm: number,
  stage: number,
): "cleared" | "next" | "locked" {
  if (!regionOpen(realm)) return "locked";
  return stage < realms[realm].previewCleared
    ? "cleared"
    : stage === realms[realm].previewCleared
      ? "next"
      : "locked";
}
export const challengeKind = (stage: number) =>
  stage === 9 ? "Boss" : stage === 3 || stage === 7 ? "Elite" : "Challenge";
