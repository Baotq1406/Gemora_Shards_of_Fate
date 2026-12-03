import type { Enemy, Hero } from "../index.ts";
import type {
  EnemyAIView,
  GemCounts,
  MatchMove,
  MoveEvaluation,
  SimulatedMatch,
  SimulationRules,
} from "./types.ts";
import { simulateMatch } from "./simulation.ts";
type Resources = Pick<Hero, "hp" | "maxHp"> & {
  guard?: number;
  mana?: number;
  rage?: number;
};
const manaValue = (mana = 0) => mana * 0.3 + (mana >= 40 ? 12 : 0);
const rageValue = (rage = 0) => rage * 0.22 + (rage >= 100 ? 20 : 0);

export function rewardValue(
  before: Resources,
  after: Resources,
  target: Resources,
  damaged: Resources,
  knockout: number,
) {
  // Apply extra value to HP actually recovered while in the critical range.
  // Scale smoothly so crossing the threshold never costs the bot points.
  const criticalHp = before.maxHp * 0.4;
  const criticalGap = (hp: number) => Math.max(0, criticalHp - hp);
  const healValue =
    0.7 * (after.hp - before.hp) +
    (criticalGap(before.hp) ** 2 - criticalGap(after.hp) ** 2) / criticalHp;
  return (
    target.hp -
    damaged.hp +
    healValue +
    0.3 *
      ((after.guard ?? 0) -
        (before.guard ?? 0) +
        (target.guard ?? 0) -
        (damaged.guard ?? 0)) +
    manaValue(after.mana) -
    manaValue(before.mana) +
    rageValue(after.rage) -
    rageValue(before.rage) +
    (target.hp > 0 && damaged.hp === 0 ? knockout : 0)
  );
}

function enemyProjection(
  engine: SimulationRules,
  input: EnemyAIView,
  counts: GemCounts,
  enemyIndex: number,
  dodged: boolean,
) {
  const base = { ...input.enemies[enemyIndex] },
    original = input.heroes[input.actor];
  const special = input.turn % 3 === 0;
  engine.prepareEnemyGuard(base, special);
  const enemy = { ...base },
    hero = { ...original };
  const effects = [...counts].map(([kind, count]) =>
    engine.applyEnemyEffect(
      enemy,
      hero,
      input.actor,
      special,
      kind,
      count,
      dodged,
    ),
  );
  const hasReserve = input.heroes.some(
    (pet, index) => index !== input.actor && pet.hp > 0,
  );
  const score = rewardValue(
    base,
    enemy,
    original,
    hero,
    hasReserve ? 90 : 1500,
  );
  return { enemy, hero, effects, score };
}

function bestPlayerReply(
  engine: SimulationRules,
  input: EnemyAIView,
  foe: Enemy,
  hero: Hero,
  enemyIndex: number,
) {
  let best: { move: MatchMove; score: number } | null = null;
  const available =
    hero.hp > 0
      ? [hero]
      : input.heroes.filter((pet, i) => i !== input.actor && pet.hp > 0);
  const base = { ...input, seed: 0, actor: 0, target: 0 };
  const attempts = engine.legalMoves(input.board);
  for (const move of attempts) {
    const preview = simulateMatch(engine, input, move, null);
    if (!preview) continue;
    for (const pet of available) {
      // Only temporary shields expire before the player's reply. Pet-owned
      // persistent guard and the pending attack charge survive the handoff.
      const start = { ...pet, guard: pet.persistentGuard ?? 0 };
      const scoreFor = (critical: boolean) => {
        const reply = {
          ...base,
          heroes: [{ ...start }],
          enemies: [{ ...foe }],
        };
        for (const [kind, count] of preview.collected)
          engine.applyEffect(reply, kind, count, critical);
        return rewardValue(
          { ...start, rage: input.rage },
          { ...reply.heroes[0], rage: reply.rage },
          foe,
          reply.enemies[0],
          input.enemies.some((e, i) => i !== enemyIndex && e.hp > 0)
            ? 90
            : 1500,
        );
      };
      const crit = preview.collected.has("attack")
        ? Math.min(1, pet.critRateBp / 10000)
        : 0;
      const score =
        (1 - crit) * scoreFor(false) + (crit ? crit * scoreFor(true) : 0);
      if (!best || score > best.score) best = { move, score };
    }
  }
  return best;
}

/** Score actual combat changes, then optionally inspect one visible player swap.
 * Critical hits and dodges are weighted by their combat probabilities. */
export function createEvaluator(
  engine: SimulationRules,
  context: EnemyAIView,
  enemyIndex: number,
) {
  const hero = context.heroes[context.actor];
  const dodgeChance = Math.min(1, hero.dodgeRateBp / 10000);
  return (test: SimulatedMatch, reply: boolean): MoveEvaluation => {
    const hit = enemyProjection(
      engine,
      context,
      test.collected,
      enemyIndex,
      false,
    );
    const dodge =
      dodgeChance && test.collected.has("attack")
        ? enemyProjection(engine, context, test.collected, enemyIndex, true)
        : null;
    const probability = dodge ? dodgeChance : 0;
    const response = (result: typeof hit) =>
      reply && context.turn < 20
        ? bestPlayerReply(
            engine,
            test.state,
            result.enemy,
            result.hero,
            enemyIndex,
          )
        : null;
    const hitReply = probability < 1 ? response(hit) : null;
    const dodgeReply = dodge && response(dodge);
    return {
      own: (1 - probability) * hit.score + probability * (dodge?.score ?? 0),
      risk:
        (1 - probability) * (hitReply?.score ?? 0) +
        probability * (dodgeReply ? dodgeReply.score : 0),
      reply: probability === 1 ? dodgeReply || null : hitReply,
      effects: probability === 1 ? dodge!.effects : hit.effects,
    };
  };
}
