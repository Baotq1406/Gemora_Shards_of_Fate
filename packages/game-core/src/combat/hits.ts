import type { Battle, Effect, Enemy, Hero } from "../battle/types.ts";
import { dealDamage, type Element } from "./elements.ts";
import { absorbShield, fieldMultiplier, timer } from "./status-effects.ts";

type Fighter = Hero | Enemy;

export function resolveHit(
  target: Fighter,
  power: number,
  element: Element,
  pierce = 0,
) {
  return dealDamage(power, element, target, (damage) =>
    absorbShield(target, damage, pierce),
  );
}

const armorMultiplier = (target: Fighter) => (target.armor ? 0.75 : 1);

function secondaryHit(
  state: Battle,
  enemy: Enemy,
  power: number,
  element: Element,
  name: string,
  visual: Effect["visual"],
): Effect {
  const hit = resolveHit(
    enemy,
    power *
      fieldMultiplier(state.field, element, "player") *
      armorMultiplier(enemy),
    element,
  );
  return {
    kind: "skill",
    visual,
    ...hit,
    target: state.enemies.indexOf(enemy),
    side: "enemy",
    text: `${name} · ${enemy.name} −${hit.amount} HP`,
  };
}

export function playerHit(
  state: Battle,
  hero: Hero,
  enemy: Enemy,
  power: number,
  options?: {
    execute?: { percent: number; inclusive?: boolean };
    markedPierce?: boolean;
  },
) {
  const mark = enemy.lunar?.source === state.actor ? enemy.lunar : undefined;
  const factor =
    (mark?.bonus ? 1.25 : 1) *
    fieldMultiplier(state.field, hero.element, "player") *
    armorMultiplier(enemy);
  const hit = resolveHit(
    enemy,
    power * factor,
    hero.element,
    mark && options?.markedPierce ? 0.3 : 0,
  );
  if (mark && options?.markedPierce) delete enemy.lunar;
  else if (mark) mark.bonus = false;

  const secondary: Effect[] = [];
  const execute = options?.execute;
  if (
    execute &&
    enemy.hp > 0 &&
    hit.amount > 0 &&
    !enemy.immortal &&
    !enemy.executeImmune
  ) {
    const remaining = enemy.hp * 100;
    const threshold = enemy.maxHp * execute.percent;
    if (
      remaining < threshold ||
      (execute.inclusive && remaining === threshold)
    ) {
      secondary.push({
        kind: "skill",
        visual: "execute",
        side: "enemy",
        target: state.enemies.indexOf(enemy),
        amount: enemy.hp,
        text: `${enemy.name} · Executed`,
      });
      enemy.hp = 0;
    }
  }

  const seed = enemy.briar;
  if (seed && enemy.hp > 0) {
    delete enemy.briar;
    secondary.push(
      secondaryHit(
        state,
        enemy,
        seed.power,
        seed.element,
        "Briar Seed",
        "seed",
      ),
    );
  }
  return { ...hit, secondary };
}

export function incomingPower(
  state: Battle,
  source: Enemy,
  target: Hero,
  power: number,
) {
  return (
    power *
    fieldMultiplier(state.field, source.element, "enemy") *
    armorMultiplier(target)
  );
}

export function afterIncomingHit(
  state: Battle,
  enemy: Enemy,
  hero: Hero,
  hpLost: number,
  hadIce: boolean,
): Effect[] {
  const effects: Effect[] = [];
  if (hadIce && enemy.chill?.reduction !== 35) {
    enemy.chill = { ...timer(state, 2), reduction: 20 };
    effects.push({
      kind: "status",
      visual: "chill",
      target: state.enemies.indexOf(enemy),
      side: "enemy",
      amount: 0,
      text: `${enemy.name} · Chill (2)`,
    });
  }
  const armor = hero.armor;
  if (armor && hero.hp > 0 && hpLost > 0) {
    const phase = state.phase ?? 0;
    if (armor.phase !== phase) {
      armor.reflected = 0;
      armor.phase = phase;
    }
    const reflected = Math.min(
      Math.floor(hero.atk * 0.5) - armor.reflected,
      Math.floor(hpLost * 0.15),
    );
    if (reflected > 0) {
      armor.reflected += reflected;
      effects.push(
        secondaryHit(
          state,
          enemy,
          reflected,
          hero.element,
          "Infernal Armor",
          "reflect",
        ),
      );
    }
  }
  return effects;
}
