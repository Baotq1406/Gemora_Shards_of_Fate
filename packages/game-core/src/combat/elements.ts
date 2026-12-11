export const ELEMENTS = [
  "normal",
  "fire",
  "nature",
  "water",
  "light",
  "dark",
] as const;
export type Element = (typeof ELEMENTS)[number];
const strongAgainst: Record<Element, Element | undefined> = {
  normal: undefined,
  fire: "nature",
  nature: "water",
  water: "fire",
  light: "dark",
  dark: "light",
};
export function elementMultiplier(
  attacker: Element = "normal",
  defender: Element = "normal",
): number {
  if (strongAgainst[attacker] === defender) return 1.25;
  if (strongAgainst[defender] === attacker) return 0.8;
  return 1;
}
export function matchupText(attacker: Element, defender: Element): string {
  return describeMultiplier(elementMultiplier(attacker, defender));
}
function describeMultiplier(multiplier: number) {
  if (multiplier > 1) return "↑ Advantage ×1.25";
  if (multiplier < 1) return "↓ Resisted ×0.80";
  return "Neutral ×1";
}
export function dealDamage(
  power: number,
  attacker: Element,
  target: {
    hp: number;
    def?: number;
    guard?: number;
    /** Subset of guard that does not expire; temporary guard is spent first. */
    persistentGuard?: number;
    immortal?: boolean;
    element: Element;
  },
  absorb?: (damage: number) => number,
) {
  const multiplier = elementMultiplier(attacker, target.element);
  const damage = Math.max(
    1,
    Math.floor((power * (100 * multiplier)) / (100 + (target.def ?? 0))),
  );
  const blocked = absorb ? absorb(damage) : Math.min(target.guard ?? 0, damage);
  if (!absorb && blocked) {
    target.guard! -= blocked;
    if (target.persistentGuard !== undefined)
      target.persistentGuard = Math.min(target.persistentGuard, target.guard!);
  }
  const amount = target.immortal
    ? damage - blocked
    : Math.min(target.hp, damage - blocked);
  if (!target.immortal) target.hp -= amount;
  const matchup =
    multiplier === 1 ? "" : " · " + describeMultiplier(multiplier);
  return { amount, blocked, matchup };
}
