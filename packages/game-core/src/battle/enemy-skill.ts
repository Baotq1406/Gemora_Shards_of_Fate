import type { Battle, Effect, Enemy } from "./types.ts";
import {
  enemySkillKit,
  type EnemyCast,
  type EnemySkill,
} from "../campaign/enemy-skills.ts";
import { shieldRoom, timer } from "../combat/status-effects.ts";

export function readyEnemySkill(enemy: Enemy): EnemyCast | undefined {
  if (!enemy.kit || enemy.hp <= 0) return;
  if ((enemy.rage ?? 0) >= 100) return "ultimate";
  if ((enemy.mana ?? 0) >= 40) return "normal";
}

/** Shared by the search projection and the real enemy phase. The hit callback
 * owns elemental modifiers, defensive equipment, shield absorption and thorns. */
export function castEnemySkill(
  state: Battle,
  enemy: Enemy,
  cast: EnemyCast,
  strike: (power: number) => Effect[],
): Effect[] {
  const hero = state.heroes[state.actor];
  if (!enemy.kit || hero.hp <= 0 || enemy.hp <= 0) return [];
  const skill: EnemySkill = enemySkillKit(enemy.kit, state.rules)[cast];
  if (cast === "ultimate") {
    if ((enemy.rage ?? 0) < 100) return [];
    enemy.rage = 0;
  } else {
    if ((enemy.mana ?? 0) < 40) return [];
    enemy.mana = (enemy.mana ?? 0) - 40;
  }
  const power =
    skill.woundedPower && hero.hp * 100 < hero.maxHp * 40
      ? skill.woundedPower
      : skill.power;
  const effects = strike((enemy.atk * power) / 100);
  const hit = effects[0];
  hit.text = `${cast === "ultimate" ? "Ultimate" : "Skill"} · ${skill.name} · ${hit.text}`;
  // A reflected knockout cannot be undone by the following heal or drain.
  if (enemy.hp <= 0) return effects;
  const target = state.enemies.indexOf(enemy);
  const heal = Math.min(
    enemy.maxHp - enemy.hp,
    Math.floor(
      (enemy.maxHp * (skill.heal ?? 0) + hit.amount * (skill.drain ?? 0)) / 100,
    ),
  );
  if (heal > 0) {
    enemy.hp += heal;
    effects.push({
      kind: "heal",
      target,
      side: "enemy",
      amount: heal,
      text: `${enemy.name} +${heal} HP`,
    });
  }
  if (skill.shield) {
    const amount = Math.min(
      shieldRoom(enemy),
      Math.floor((enemy.maxHp * skill.shield) / 100),
    );
    enemy.guard = (enemy.guard ?? 0) + amount;
    if (amount)
      effects.push({
        kind: "guard",
        target,
        side: "enemy",
        amount,
        text: `${enemy.name} +${amount} shield`,
      });
  }
  if (
    skill.chill &&
    hit.amount > 0 &&
    hero.hp > 0 &&
    hero.chill?.reduction !== 35
  ) {
    const duration = Math.max(hero.chill?.remaining ?? 0, skill.chill);
    hero.chill = { ...timer(state, duration), reduction: 20 };
    effects.push({
      kind: "status",
      target: state.actor,
      side: "player",
      amount: 0,
      text: `${hero.name} · Chill (${duration})`,
    });
  }
  return effects;
}
