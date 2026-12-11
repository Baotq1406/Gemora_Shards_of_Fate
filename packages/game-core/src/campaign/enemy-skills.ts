import { WOODS_BALANCE_RULES } from "../combat/status-effects.ts";

/** Percentages use the caster's ATK or max HP. Drain uses actual HP removed.
 * A kit key is stable across translations, sprite changes and battle replays. */
export type EnemySkill = {
  name: string;
  power: number;
  shield?: number;
  heal?: number;
  drain?: number;
  chill?: number;
  woundedPower?: number;
};

type EnemyKit = { normal: EnemySkill; ultimate: EnemySkill };
export const ENEMY_SKILLS = {
  sprout: {
    normal: { name: "Bud Bite", power: 95 },
    ultimate: { name: "Petal Gust", power: 175 },
  },
  brookbell: {
    normal: { name: "Dew Splash", power: 75, heal: 4 },
    ultimate: { name: "Bell Tide", power: 165, heal: 6 },
  },
  beetle: {
    normal: { name: "Shell Brace", power: 70, shield: 8 },
    ultimate: { name: "Root Ram", power: 175, shield: 10 },
  },
  stag: {
    normal: { name: "Antler Ward", power: 95, shield: 10 },
    ultimate: { name: "Grove Charge", power: 210, shield: 12 },
  },
  mossback: {
    normal: { name: "Moss Leech", power: 110, drain: 40 },
    ultimate: { name: "Bog Feast", power: 190, drain: 50 },
  },
  moth: {
    normal: { name: "Cold Dust", power: 90, chill: 1 },
    ultimate: { name: "Moon Frost", power: 185, chill: 2 },
  },
  acorncap: {
    normal: { name: "Nut Volley", power: 105, woundedPower: 145 },
    ultimate: { name: "Oakfall", power: 195, woundedPower: 245 },
  },
  boar: {
    normal: { name: "Tusk Rush", power: 145 },
    ultimate: { name: "Stampede", power: 265 },
  },
  owl: {
    normal: { name: "Dusk Veil", power: 105, shield: 6 },
    ultimate: { name: "Winter Cry", power: 210, chill: 2 },
  },
  elderbloom: {
    normal: { name: "Thorn Crown", power: 115, shield: 6 },
    ultimate: { name: "Wild Bloom", power: 230, drain: 25 },
  },
} satisfies Record<string, EnemyKit>;

export type EnemyKitId = keyof typeof ENEMY_SKILLS;
export type EnemyCast = keyof EnemyKit;

// Leave the rule-4 coefficients stable so an existing victory transcript
// still produces the same damage, AI choices and rewards.
const balancedKits: Partial<Record<EnemyKitId, EnemyKit>> = {
  beetle: {
    normal: { ...ENEMY_SKILLS.beetle.normal, shield: 10 },
    ultimate: { ...ENEMY_SKILLS.beetle.ultimate, power: 185, shield: 12 },
  },
  stag: {
    normal: { ...ENEMY_SKILLS.stag.normal, power: 110, shield: 12 },
    ultimate: { ...ENEMY_SKILLS.stag.ultimate, power: 230, shield: 14 },
  },
  mossback: {
    normal: { ...ENEMY_SKILLS.mossback.normal, power: 120, drain: 50 },
    ultimate: { ...ENEMY_SKILLS.mossback.ultimate, power: 215, drain: 60 },
  },
  moth: {
    normal: { ...ENEMY_SKILLS.moth.normal, power: 105 },
    ultimate: { ...ENEMY_SKILLS.moth.ultimate, power: 225 },
  },
  acorncap: {
    normal: { ...ENEMY_SKILLS.acorncap.normal, woundedPower: 170 },
    ultimate: { ...ENEMY_SKILLS.acorncap.ultimate, woundedPower: 270 },
  },
  boar: {
    normal: { ...ENEMY_SKILLS.boar.normal, power: 160 },
    ultimate: { ...ENEMY_SKILLS.boar.ultimate, power: 285 },
  },
  owl: {
    normal: { ...ENEMY_SKILLS.owl.normal, power: 125, shield: 8 },
    ultimate: { ...ENEMY_SKILLS.owl.ultimate, power: 240 },
  },
  elderbloom: {
    normal: { ...ENEMY_SKILLS.elderbloom.normal, power: 130, shield: 7 },
    ultimate: { ...ENEMY_SKILLS.elderbloom.ultimate, power: 280, drain: 35 },
  },
};

export function enemySkillKit(id: EnemyKitId, rules?: number): EnemyKit {
  return (
    (rules === WOODS_BALANCE_RULES && balancedKits[id]) || ENEMY_SKILLS[id]
  );
}

/** Generate HUD text from the same coefficients as the damage resolver. */
export function describeEnemySkill(skill: EnemySkill) {
  return [
    skill.name,
    `${skill.power}% ATK`,
    skill.woundedPower && `${skill.woundedPower}% ATK vs pets below 40% HP`,
    skill.shield && `Shield ${skill.shield}% max HP for one player turn`,
    skill.heal && `Heal ${skill.heal}% max HP`,
    skill.drain && `Drain ${skill.drain}% of HP lost`,
    skill.chill &&
      `On HP damage, −20% Mana from gems for ${skill.chill} turn${skill.chill > 1 ? "s" : ""}`,
  ]
    .filter(Boolean)
    .join(" · ");
}
