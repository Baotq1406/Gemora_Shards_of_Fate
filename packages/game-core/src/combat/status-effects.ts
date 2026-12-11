import type { Battle, Enemy, Hero } from "../battle/types.ts";
import type { Element } from "./elements.ts";

export const PET_SKILL_RULES = 3;
export const ENEMY_SKILL_RULES = 4;
export const WOODS_BALANCE_RULES = 5;
export const usesEnemySkills = (state: Pick<Battle, "rules">) =>
  state.rules === ENEMY_SKILL_RULES || state.rules === WOODS_BALANCE_RULES;
export const usesPetSkills = (state: Pick<Battle, "rules">) =>
  state.rules === PET_SKILL_RULES || usesEnemySkills(state);
export type Side = "player" | "enemy";

type Timed = { remaining: number; applied: number };
export type Battlefield = Timed & { kind: "burning" | "radiant"; side: Side };
export type CombatEffects = {
  shields?: { source: string; amount: number }[];
  armor?: Timed & { reflected: number; phase: number };
  chill?: Timed & { reduction: 20 | 35 };
  briar?: Timed & { power: number; source: number; element: Element };
  lunar?: Timed & { source: number; bonus: boolean };
};
type Fighter = Hero | Enemy;

export const timer = (
  state: Pick<Battle, "phase">,
  remaining: number,
): Timed => ({
  remaining,
  applied: state.phase ?? 0,
});

export function finishCombatPhase(state: Battle, side: Side) {
  if (!usesPetSkills(state)) return;
  const phase = state.phase ?? 0;
  const expires = (effect?: Timed) =>
    effect && effect.applied !== phase && --effect.remaining === 0;
  for (const pet of side === "player" ? state.heroes : state.enemies) {
    if (expires(pet.armor)) delete pet.armor;
    if (expires(pet.chill)) delete pet.chill;
    if (expires(pet.briar)) delete pet.briar;
    if (expires(pet.lunar)) delete pet.lunar;
  }
  if (expires(state.field)) delete state.field;
  state.phase = phase + 1;
}

export function fieldMultiplier(
  field: Battlefield | undefined,
  element: Element,
  side: Side,
) {
  if (field?.kind === "burning")
    return element === "fire" ? 1.25 : element === "water" ? 0.75 : 1;
  return field?.kind === "radiant" && field.side === side ? 1.15 : 1;
}

export function shieldRoom(pet: Fighter) {
  return Math.max(0, Math.floor(pet.maxHp * 0.3) - (pet.guard ?? 0));
}

// guard remains the total for the HUD and existing equipment. Layers track only
// the durable portion, in grant order. Temporary shield is always spent first.
export function grantShield(pet: Hero, source: string, value: number) {
  const layers = (pet.shields ??= []);
  const layer = layers.find((shield) => shield.source === source);
  const amount = Math.min(
    shieldRoom(pet),
    Math.max(0, value - (layer?.amount ?? 0)),
  );
  if (amount > 0) {
    if (layer) layer.amount += amount;
    else layers.push({ source, amount });
    pet.guard += amount;
    pet.persistentGuard = (pet.persistentGuard ?? 0) + amount;
  }
  return amount;
}

export function absorbShield(pet: Fighter, damage: number, pierce: number) {
  const total = pet.guard ?? 0;
  const eligible = total - Math.floor(total * pierce);
  const blocked = Math.min(eligible, damage);
  if (!blocked) return 0;
  if (pet.shields) {
    const persistent = pet.shields.reduce(
      (sum, layer) => sum + layer.amount,
      0,
    );
    const temporary = total - persistent;
    let remaining = Math.max(0, blocked - temporary);
    for (const layer of pet.shields) {
      const spent = Math.min(layer.amount, remaining);
      layer.amount -= spent;
      remaining -= spent;
    }
    pet.shields = pet.shields.filter((layer) => layer.amount > 0);
    if ("persistentGuard" in pet)
      pet.persistentGuard = pet.shields.reduce(
        (sum, layer) => sum + layer.amount,
        0,
      );
  }
  pet.guard = total - blocked;
  return blocked;
}

export const manaFromGems = (pet: Fighter, count: number) =>
  Math.floor((count * 6 * (100 - (pet.chill?.reduction ?? 0))) / 100);

export function clearLunarFromFallenCasters(state: Battle) {
  for (const enemy of state.enemies) {
    if (enemy.lunar && !state.heroes[enemy.lunar.source]?.hp)
      delete enemy.lunar;
  }
}

export function combatStatus(pet: Fighter): string[] {
  return [
    ...(pet.shields ?? []).map(
      ({ source, amount }) => `${source} · ${amount} shield`,
    ),
    ...("nextAttackMultiplier" in pet && pet.nextAttackMultiplier
      ? ["Crystal Guard · next sword +35%"]
      : []),
    ...(pet.armor ? [`Infernal Armor · ${pet.armor.remaining}`] : []),
    ...(pet.chill
      ? [
          `${pet.chill.reduction === 35 ? "Deep Chill" : "Chill"} · ${pet.chill.remaining}`,
        ]
      : []),
    ...(pet.briar ? [`Briar Seed · ${pet.briar.remaining}`] : []),
    ...(pet.lunar
      ? [
          `Lunar Mark · ${pet.lunar.remaining}${pet.lunar.bonus ? " · +25% ready" : ""}`,
        ]
      : []),
  ];
}
