import type { Battle } from "../index.ts";
import type {
  EnemyStrategy,
  MatchAI,
  SearchOptions,
  SimulationRules,
} from "./types.ts";
import { AI_PROFILES } from "./profiles.ts";
import { createEvaluator } from "./evaluation.ts";
import { simulateMatch } from "./simulation.ts";
import { greedyStrategy } from "./strategies/greedy.ts";
import { tacticalStrategy } from "./strategies/tactical.ts";

const strategies: Record<MatchAI, EnemyStrategy> = {
  B: greedyStrategy,
  C: tacticalStrategy,
};

/** The only live-state entry point. Strip live RNG before handing data to strategies.
 * The caller repairs deadlocks, chooses the returned swap and owns real execution. */
export function searchEnemyMoves(
  engine: SimulationRules,
  input: Battle,
  policy: MatchAI,
  options: SearchOptions = {},
) {
  const { seed, ...publicState } = input;
  void seed;
  const context = { ...publicState, actor: options.actor ?? input.actor };
  const profile = {
    ...AI_PROFILES[policy],
    replyWeight: options.replyWeight ?? AI_PROFILES[policy].replyWeight,
  };
  return strategies[policy](
    {
      moves: options.moves ?? engine.legalMoves(context.board),
      simulate: (move, sampleSeed) =>
        simulateMatch(engine, context, move, sampleSeed),
      evaluate: createEvaluator(engine, context, options.enemy ?? input.target),
    },
    profile,
  );
}
