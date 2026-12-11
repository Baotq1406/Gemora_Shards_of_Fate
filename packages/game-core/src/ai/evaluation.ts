import { readyEnemySkill } from "../battle/enemy-skill.ts";
import type { Effect, Enemy, Hero } from "../index.ts";
import type {
  EnemyAIView,
  GemCounts,
  MatchMove,
  MoveEvaluation,
  SimulatedMatch,
  SimulationRules,
} from "./types.ts";
import { simulateMatch } from "./simulation.ts";
import { finishCombatPhase, usesPetSkills } from "../combat/status-effects.ts";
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
  skillDodged: boolean,
) {
  const base = { ...input.enemies[enemyIndex] },
    original = input.heroes[input.actor];
  const special = input.turn % 3 === 0;
  engine.prepareEnemyGuard(base, special);
  const v3 = usesPetSkills(input);
  const enemy = v3 ? structuredClone(base) : { ...base };
  const hero = v3 ? structuredClone(original) : { ...original };
  const projection = v3
    ? {
        ...input,
        seed: 0,
        heroes: input.heroes.map((pet, i) =>
          i === input.actor ? hero : structuredClone(pet),
        ),
        enemies: input.enemies.map((pet, i) =>
          i === enemyIndex ? enemy : structuredClone(pet),
        ),
        field: structuredClone(input.field),
      }
    : undefined;
  const effects: Effect[] = [];
  engine.resolveEnemyPayout(
    projection,
    enemy,
    hero,
    input.actor,
    special,
    counts,
    (kind) => (kind === "skill" ? skillDodged : dodged),
    (entries) => effects.push(...entries),
  );
  if (projection) finishCombatPhase(projection, "enemy");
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
  return { enemy, hero, effects, score, projection };
}

function bestPlayerReply(
  engine: SimulationRules,
  input: EnemyAIView,
  foe: Enemy,
  hero: Hero,
  enemyIndex: number,
) {
  if (usesPetSkills(input) && foe.hp <= 0) return null;
  let best: { move: MatchMove; score: number } | null = null;
  const available =
    hero.hp > 0
      ? [input.actor]
      : input.heroes.flatMap((pet, i) =>
          i !== input.actor && pet.hp > 0 ? [i] : [],
        );
  const base = { ...input, seed: 0, target: 0, turn: input.turn + 1 };
  const attempts = engine.legalMoves(input.board);
  for (const move of attempts) {
    const preview = simulateMatch(engine, input, move, null);
    if (!preview) continue;
    for (const actor of available) {
      const pet = actor === input.actor ? hero : input.heroes[actor];
      // Only temporary shields expire before the player's reply. Pet-owned
      // persistent guard and the pending attack charge survive the handoff.
      const start = { ...pet, guard: pet.persistentGuard ?? 0 };
      const scoreFor = (critical: boolean) => {
        const reply = {
          ...base,
          actor,
          heroes: input.heroes.map((ally, i) => ({
            ...(i === actor ? start : i === input.actor ? hero : ally),
          })),
          enemies: [{ ...foe }],
        };
        if (usesPetSkills(input)) {
          // Board simulation is read-only here. Copy only mutable combat data.
          reply.heroes = structuredClone(reply.heroes);
          reply.enemies = structuredClone(reply.enemies);
        }
        engine.applyMatchRewards(reply, preview.collected, undefined, critical);
        const allyHealing = reply.heroes.reduce(
          (total, ally, i) =>
            total +
            (i !== actor && i !== input.actor
              ? ally.hp - input.heroes[i].hp
              : 0),
          0,
        );
        return (
          rewardValue(
            { ...start, rage: input.rage },
            { ...reply.heroes[actor], rage: reply.rage },
            foe,
            reply.enemies[0],
            input.enemies.some((e, i) => i !== enemyIndex && e.hp > 0)
              ? 90
              : 1500,
          ) +
          0.7 * allyHealing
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
    // Independent skill and sword rolls. Skip impossible branches, and use
    // the first possible outcome for the diagnostic effect list and reply.
    const rolls = (attacks: boolean): [boolean, number][] =>
      !attacks || !dodgeChance
        ? [[false, 1]]
        : dodgeChance === 1
          ? [[true, 1]]
          : [
              [false, 1 - dodgeChance],
              [true, dodgeChance],
            ];
    const result: MoveEvaluation = {
      own: 0,
      risk: 0,
      reply: null,
      effects: [],
    };
    for (const [missSkill, p] of rolls(
      !!readyEnemySkill(context.enemies[enemyIndex]),
    )) {
      for (const [missSword, q] of rolls(test.collected.has("attack"))) {
        const hit = enemyProjection(
          engine,
          context,
          test.collected,
          enemyIndex,
          missSword,
          missSkill,
        );
        const response =
          reply && context.turn < 20
            ? bestPlayerReply(
                engine,
                hit.projection
                  ? { ...hit.projection, board: test.state.board }
                  : test.state,
                hit.enemy,
                hit.hero,
                enemyIndex,
              )
            : null;
        if (!result.effects.length) {
          result.effects = hit.effects;
          result.reply = response;
        }
        result.own += p * q * hit.score;
        result.risk += p * q * (response?.score ?? 0);
      }
    }
    return result;
  };
}
