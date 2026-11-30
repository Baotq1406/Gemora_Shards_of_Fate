import { tileArt as art } from "../rendering/board-renderer";

export const info = {
  attack: {
    name: "Dragon Sword",
    desc: "Match 3 to deal 100% of the active pet's ATK to the selected target.",
  },
  heal: {
    name: "Vital Heart",
    desc: "Match 3 to restore 6% max HP to the active pet.",
  },
  guard: {
    name: "Dragon Shield",
    desc: "Match 3 to grant a shield equal to 9% max HP. Expires after the turn.",
  },
  mana: {
    name: "Storm Crystal",
    desc: "Match 3 to restore 18 mana. Regular skills cost 40 mana.",
  },
  rage: {
    name: "Dragon Rage",
    desc: "Match 3 to gain 24 team Rage. At 100, activate the current pet's Ultimate.",
  },
  prism: {
    name: "Fate Prism",
    desc: "Match 5+ in a line to instantly collect all sigils of that kind.",
  },
};
export const specialName = {
  none: "",
  row: "Row Charge",
  column: "Column Charge",
  burst: "Burst 3×3",
  prism: "Prism",
  double: "Double value (×2)",
};
export const bonusNames = {
  row: "Row sweep",
  column: "Column sweep",
  burst: "Burst 3x3",
  prism: "Fate Prism",
};
export const image = (kind: keyof typeof info, cls = "") =>
  `<img class="${cls}" src="${art(kind)}" width="160" height="160" alt="" draggable="false">`;
export const rewardNames = {
  attack: "Attack",
  heal: "Healing",
  guard: "Shield",
  mana: "Mana",
  rage: "Rage",
};
