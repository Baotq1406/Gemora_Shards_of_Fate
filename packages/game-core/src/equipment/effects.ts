import type { Battle, Effect, Enemy, Hero } from "../battle/types.ts";
import type { ActionKind } from "../board/types.ts";
import { equipmentEffects } from "./catalog.ts";

export const EQUIPMENT_BATTLE_RULES = 2;

const percentOfHp = (pet: Hero, percent: number) =>
  Math.floor((pet.maxHp * percent) / 100);

function temporaryShield(state: Battle, percent: number, name: string): Effect {
  const pet = state.heroes[state.actor];
  const amount = Math.max(
    0,
    Math.min(percentOfHp(pet, 30) - pet.guard, percentOfHp(pet, percent)),
  );
  pet.guard += amount;
  return {
    kind: "guard",
    target: state.actor,
    amount,
    text: `${name}: +${amount} shield`,
    equipmentSet: pet.equipmentSet,
  };
}

function honeybloom(state: Battle): Effect[] {
  const wearer = state.heroes[state.actor];
  if (
    wearer.equipmentSet !== "HONEYBLOOM" ||
    wearer.honeybloomTurn === state.turn
  )
    return [];
  wearer.honeybloomTurn = state.turn;
  const lowest = state.heroes.reduce(
    (best, ally, i, heroes) =>
      ally.hp > 0 &&
      (best === -1 ||
        ally.hp * heroes[best].maxHp < heroes[best].hp * ally.maxHp)
        ? i
        : best,
    -1,
  );
  if (lowest === -1) return [];
  const ally = state.heroes[lowest];
  const amount = Math.min(
    ally.maxHp - ally.hp,
    percentOfHp(ally, equipmentEffects.HONEYBLOOM.hpPercent),
  );
  ally.hp += amount;
  return [
    {
      kind: "heal",
      target: lowest,
      amount,
      text: `Honeybloom: ${ally.name} +${amount} HP`,
      equipmentSet: "HONEYBLOOM",
    },
  ];
}

export function afterMatchReward(
  state: Battle,
  kind: ActionKind,
  count: number,
  reward: Effect,
): Effect[] {
  const wearer = state.heroes[state.actor];
  if (kind === "heal" && reward.amount > 0) return honeybloom(state);
  if (
    kind === "guard" &&
    wearer.equipmentSet === "TIDEGUARD" &&
    count >= equipmentEffects.TIDEGUARD.minGuard
  ) {
    return [
      temporaryShield(state, equipmentEffects.TIDEGUARD.hpPercent, "Tideguard"),
    ];
  }
  return [];
}

export function afterSkill(
  state: Battle,
  ultimate: boolean,
  effects: Effect[],
): Effect[] {
  const wearer = state.heroes[state.actor];
  if (
    wearer.equipmentSet === "HONEYBLOOM" &&
    effects.some((effect) => effect.kind === "heal" && effect.amount > 0)
  )
    return honeybloom(state);
  if (ultimate) return [];
  if (wearer.equipmentSet === "SUNFORGE_SOVEREIGN") {
    wearer.sunforgeUntil =
      state.turn + equipmentEffects.SUNFORGE_SOVEREIGN.duration;
    return [];
  }
  if (
    wearer.equipmentSet !== "PRISM_WARDEN" ||
    state.turn < (wearer.wardenReadyTurn ?? 0)
  )
    return [];
  const { hpPercent, mana, cooldown } = equipmentEffects.PRISM_WARDEN;
  wearer.wardenReadyTurn = state.turn + cooldown;
  const shield = temporaryShield(state, hpPercent, "Prism Warden");
  const target = state.heroes.reduce(
    (best, pet, index, heroes) =>
      index !== state.actor &&
      pet.hp > 0 &&
      (best === -1 || pet.mana < heroes[best].mana)
        ? index
        : best,
    -1,
  );
  if (target === -1) return [shield];
  const ally = state.heroes[target];
  const amount = Math.min(mana, 100 - ally.mana);
  ally.mana += amount;
  return [
    shield,
    {
      kind: "mana",
      target,
      amount,
      text: `Prism Warden: ${ally.name} +${amount} Mana`,
      equipmentSet: "PRISM_WARDEN",
    },
  ];
}

export function swordSetBonus(
  hero: Hero,
  turn: number,
  collectedMana: boolean,
) {
  if (hero.equipmentSet === "FROSTFIN" && collectedMana)
    return equipmentEffects.FROSTFIN.attackPercent;
  if (
    hero.equipmentSet === "SUNFORGE_SOVEREIGN" &&
    hero.sunforgeUntil !== undefined
  ) {
    const charged = turn <= hero.sunforgeUntil;
    delete hero.sunforgeUntil;
    if (charged) return equipmentEffects.SUNFORGE_SOVEREIGN.attackPercent;
  }
  return 0;
}

export function eclipseBonus(hero: Hero, enemy: Enemy, turn: number) {
  const { hpThreshold, attackPercent } = equipmentEffects.ECLIPSE_REGENT;
  if (
    hero.equipmentSet !== "ECLIPSE_REGENT" ||
    hero.eclipseTurn === turn ||
    enemy.immortal ||
    enemy.hp <= 0 ||
    enemy.hp * 100 > enemy.maxHp * hpThreshold
  )
    return 0;
  hero.eclipseTurn = turn;
  return attackPercent;
}

export function verdantReduction(hero: Hero) {
  const { hpThreshold, reduction } = equipmentEffects.VERDANT_SENTINEL;
  if (
    hero.equipmentSet !== "VERDANT_SENTINEL" ||
    hero.verdantUsed ||
    hero.hp <= 0 ||
    hero.hp * 100 > hero.maxHp * hpThreshold
  )
    return 0;
  hero.verdantUsed = true;
  return reduction;
}
