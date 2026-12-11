// Public game rules API shared by clients, server and stored battle consumers.
export * from "./battle/battle.ts";
export * from "./battle/types.ts";
export * from "./board/types.ts";
export { adjacent, findMatches, legalMoves } from "./board/rules.ts";
export * from "./pets/stats.ts";
export * from "./pets/skills.ts";
export { PET_SKILL_DESIGN } from "./pets/skill-design.ts";
export {
  ENEMY_SKILLS,
  enemySkillKit,
  describeEnemySkill,
} from "./campaign/enemy-skills.ts";
export {
  PET_SKILL_RULES,
  ENEMY_SKILL_RULES,
  WOODS_BALANCE_RULES,
  combatStatus,
  usesPetSkills,
} from "./combat/status-effects.ts";
export * from "./practice/settings.ts";

export * from "./pets/growth.ts";
export * from "./equipment/catalog.ts";
export { EQUIPMENT_BATTLE_RULES } from "./equipment/effects.ts";
