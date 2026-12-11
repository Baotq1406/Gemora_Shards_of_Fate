import type { Species } from "./catalog.ts";
import { SPECIES_SKILLS } from "./skills.ts";

type Allies = "self" | "team" | "allies" | "lowest";
export type SkillStep =
  | {
      kind: "damage";
      percent: number;
      lowHpPercent?: number;
      execute?: { percent: number; inclusive?: boolean };
      markedPierce?: boolean;
      drain?: number;
    }
  | { kind: "heal"; target: Allies; percent: number }
  | { kind: "shield"; target: Allies; percent: number }
  | { kind: "mana"; target: Allies; amount: number }
  | { kind: "crystal" | "armor" | "chill" | "briar" | "lunar" }
  | { kind: "field"; field: "burning" | "radiant" };
type Skill = {
  name: string;
  description: string;
  summary: string;
  steps: readonly SkillStep[];
};

const skill = (
  name: string,
  summary: string,
  description: string,
  ...steps: SkillStep[]
): Skill => ({ name, summary, description, steps });
const damage = (percent: number): SkillStep => ({ kind: "damage", percent });

export const PET_SKILL_DESIGN: Record<
  Species,
  { normal: Skill; ultimate: Skill }
> = {
  gem: {
    normal: skill(
      "Crystal Guard",
      "50 shield / +35% hit",
      SPECIES_SKILLS.gem.normal.description,
      { kind: "crystal" },
    ),
    ultimate: skill(
      "Crystal Rush",
      "320% ATK",
      SPECIES_SKILLS.gem.ultimate.description,
      damage(320),
    ),
  },
  emberhorn: {
    normal: skill(
      "Fire Breath",
      "180% ATK",
      SPECIES_SKILLS.emberhorn.normal.description,
      damage(180),
    ),
    ultimate: skill(
      "Inferno Roar",
      "360% ATK",
      SPECIES_SKILLS.emberhorn.ultimate.description,
      damage(360),
    ),
  },
  coralfin: {
    normal: skill(
      "Healing Wave",
      "Team heal 12%",
      SPECIES_SKILLS.coralfin.normal.description,
      { kind: "heal", target: "team", percent: 12 },
    ),
    ultimate: skill(
      "Tidal Renewal",
      "Team heal 24%",
      SPECIES_SKILLS.coralfin.ultimate.description,
      { kind: "heal", target: "team", percent: 24 },
    ),
  },
  leafwing: {
    normal: skill(
      "Leaf Ward",
      "Team shield 12%",
      "Grant each living ally a durable shield of 12% max HP. Refresh the Leafwing layer without stacking.",
      { kind: "shield", target: "team", percent: 12 },
    ),
    ultimate: skill(
      "Verdant Aegis",
      "Team shield 24%",
      "Grant each living ally a durable shield of 24% max HP. Shares the Leafwing layer with Leaf Ward.",
      { kind: "shield", target: "team", percent: 24 },
    ),
  },
  glimwing: {
    normal: skill(
      "Spark Relay",
      "Allies +12 MP",
      "Give 12 Mana to each other living ally, including reserves.",
      { kind: "mana", target: "allies", amount: 12 },
    ),
    ultimate: skill(
      "Guiding Aurora",
      "Allies +24 MP · Heal 8%",
      "Give 24 Mana to each other living ally, then heal the living team for 8% max HP.",
      { kind: "mana", target: "allies", amount: 24 },
      { kind: "heal", target: "team", percent: 8 },
    ),
  },
  ashclaw: {
    normal: skill(
      "Cinder Roar",
      "Armor · 3 turns",
      "Reduce incoming damage by 25%. While alive, reflect 15% of HP lost to direct hits, capped at 50% ATK per enemy phase.",
      { kind: "armor" },
    ),
    ultimate: skill(
      "Caldera Break",
      "Burning Field · 5 turns",
      "Fire deals 25% more damage and Water deals 25% less damage on both sides.",
      { kind: "field", field: "burning" },
    ),
  },
  frostshell: {
    normal: skill(
      "Ice Carapace",
      "Shield 20% · Chill",
      "Gain a durable ice shield of 20% max HP. A direct hit while the ice layer is present reduces the attacker's gem Mana by 20% for 2 turns.",
      { kind: "shield", target: "self", percent: 20 },
    ),
    ultimate: skill(
      "Glacier Bastion",
      "240% ATK · Deep Chill",
      "Deal 240% ATK. On hit, reduce the target's gem Mana by 35% for 3 turns.",
      damage(240),
      { kind: "chill" },
    ),
  },
  thornpaw: {
    normal: skill(
      "Briar Mark",
      "120% ATK · Briar Seed",
      "Deal 120% ATK and plant a 3-turn Seed. The next allied direct hit detonates it for 80% of Thornpaw's ATK at planting.",
      damage(120),
      { kind: "briar" },
    ),
    ultimate: skill(
      "Wild Hunt",
      "230% ATK · HP drain",
      "Deal 230% ATK and heal for 40% of the HP actually lost to this hit.",
      { kind: "damage", percent: 230, drain: 40 },
    ),
  },
  duskfox: {
    normal: skill(
      "Dusk Fang",
      "145–210% ATK",
      "Deal 145% ATK, or 210% when the target starts the hit below 40% HP.",
      { kind: "damage", percent: 145, lowHpPercent: 210 },
    ),
    ultimate: skill(
      "Nightfall",
      "290% ATK · Execute <5%",
      "Deal 290% ATK. Execute targets below 5% HP after the hit if it removed HP. Bosses and immortal dummies are immune to execution.",
      { kind: "damage", percent: 290, execute: { percent: 5 } },
    ),
  },
  auralis: {
    normal: skill(
      "Dawnveil",
      "Heal 14% · Shield 10%",
      "Heal the living ally with the lowest HP percentage for 14%, then grant a 10% durable shield.",
      { kind: "heal", target: "lowest", percent: 14 },
      { kind: "shield", target: "lowest", percent: 10 },
    ),
    ultimate: skill(
      "Aurora Sanctuary",
      "Team heal 16% · Shield 12%",
      "Heal living allies for 16% and shield them for 12%. Radiant Field boosts your team's damage by 15% for 5 turns.",
      { kind: "heal", target: "team", percent: 16 },
      { kind: "shield", target: "team", percent: 12 },
      { kind: "field", field: "radiant" },
    ),
  },
  noctyra: {
    normal: skill(
      "Lunar Imprint",
      "135% ATK · Lunar Mark",
      "Deal 135% ATK and mark for 3 turns. Noctyra's next direct hit on the marked target deals 25% extra damage.",
      damage(135),
      { kind: "lunar" },
    ),
    ultimate: skill(
      "Eclipse Weave",
      "220% ATK · Execute ≤12%",
      "Deal 220% ATK. On a marked target, bypass 30% of current shield and consume the mark. Execute at 12% HP or below after removing HP. Bosses and immortal dummies are immune to execution.",
      {
        kind: "damage",
        percent: 220,
        execute: { percent: 12, inclusive: true },
        markedPierce: true,
      },
    ),
  },
};
