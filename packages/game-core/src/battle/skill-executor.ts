import type { Battle, Effect, Enemy, Hero } from "./types.ts";
import { PET_SKILL_DESIGN, type SkillStep } from "../pets/skill-design.ts";
import { grantShield, timer } from "../combat/status-effects.ts";

export type SkillDamage = Extract<SkillStep, { kind: "damage" }>;
type Hit = {
  amount: number;
  matchup: string;
  secondary?: Effect[];
  blocked: number;
  equipmentSet?: Effect["equipmentSet"];
  equipmentAmount?: number;
};

export function executePetSkill(
  state: Battle,
  ultimate: boolean,
  attack: (target: Enemy, power: number, step: SkillDamage) => Hit,
): Effect[] {
  const hero = state.heroes[state.actor];
  const skill =
    PET_SKILL_DESIGN[hero.species][ultimate ? "ultimate" : "normal"];
  const target = state.enemies[state.target];
  const living = state.heroes.flatMap((ally, index) =>
    ally.hp > 0 ? [index] : [],
  );
  // Resolve once so Dawnveil shields the same pet it just healed.
  const lowest = living.reduce((best, index) => {
    const a = state.heroes[index],
      b = state.heroes[best];
    const difference = a.hp * b.maxHp - b.hp * a.maxHp;
    return difference < 0 || (difference === 0 && index === state.actor)
      ? index
      : best;
  }, living[0]);
  const targets = {
    self: [state.actor],
    team: living,
    allies: living.filter((i) => i !== state.actor),
    lowest: [lowest],
  };
  const effects: Effect[] = [];
  const emit = (
    kind: Effect["kind"],
    index: number,
    amount: number,
    detail: string,
    side: Effect["side"] = "player",
  ) =>
    effects.push({
      kind,
      amount,
      target: index,
      side,
      text: `${skill.name} · ${detail}`,
    });
  const heal = (ally: Hero, index: number, value: number) => {
    const amount = ally.hp > 0 ? Math.min(ally.maxHp - ally.hp, value) : 0;
    ally.hp += amount;
    emit("heal", index, amount, `${ally.name} +${amount} HP`);
  };

  for (const step of skill.steps) {
    switch (step.kind) {
      case "damage": {
        const percent =
          step.lowHpPercent && target.hp * 100 < target.maxHp * 40
            ? step.lowHpPercent
            : step.percent;
        const { secondary, ...hit } = attack(
          target,
          (hero.atk * percent) / 100,
          step,
        );
        effects.push({
          ...hit,
          kind: "skill",
          target: state.target,
          side: "enemy",
          text: `${skill.name} · ${target.name} −${hit.amount} HP${hit.matchup}`,
        });
        effects.push(...(secondary ?? []));
        if (step.drain)
          heal(
            hero,
            state.actor,
            target.immortal ? 0 : Math.floor((hit.amount * step.drain) / 100),
          );
        break;
      }
      case "heal":
      case "shield":
      case "mana":
        for (const index of targets[step.target]) {
          const ally = state.heroes[index];
          if (step.kind === "heal")
            heal(ally, index, Math.floor((ally.maxHp * step.percent) / 100));
          else if (step.kind === "shield") {
            const amount = grantShield(
              ally,
              hero.name,
              Math.floor((ally.maxHp * step.percent) / 100),
            );
            emit("guard", index, amount, `${ally.name} +${amount} shield`);
          } else {
            const amount = Math.min(100 - ally.mana, step.amount);
            ally.mana += amount;
            emit("mana", index, amount, `${ally.name} +${amount} Mana`);
          }
        }
        break;
      case "crystal":
        hero.nextAttackMultiplier = 1.35;
        emit(
          "guard",
          state.actor,
          grantShield(hero, hero.name, 50),
          "Crystal shield · next sword +35%",
        );
        break;
      case "armor":
        hero.armor = { ...timer(state, 3), reflected: 0, phase: -1 };
        emit("status", state.actor, 0, "Infernal Armor · 3 turns");
        break;
      case "field":
        state.field = { kind: step.field, side: "player", ...timer(state, 5) };
        emit(
          "status",
          state.actor,
          0,
          step.field === "burning"
            ? "Burning Field · 5 turns"
            : "Radiant Field · 5 turns",
        );
        break;
      case "chill":
      case "briar":
      case "lunar":
        // PvE opponents currently have no dodge stat. Damage and on-hit effects
        // share this target, and a kill never leaves a new mark on the corpse.
        if (target.hp <= 0) break;
        if (step.kind === "chill")
          target.chill = { ...timer(state, 3), reduction: 35 };
        if (step.kind === "briar")
          target.briar = {
            ...timer(state, 3),
            power: hero.atk * 0.8,
            source: state.actor,
            element: hero.element,
          };
        if (step.kind === "lunar")
          target.lunar = {
            ...timer(state, 3),
            source: state.actor,
            bonus: true,
          };
        emit(
          "status",
          state.target,
          0,
          `${target.name} · ${step.kind === "chill" ? "Deep Chill" : step.kind === "briar" ? "Briar Seed" : "Lunar Mark"}`,
          "enemy",
        );
        break;
    }
  }
  return effects;
}
