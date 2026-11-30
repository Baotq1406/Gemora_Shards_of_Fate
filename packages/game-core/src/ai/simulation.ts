import type { Frame } from "../index.ts";
import type {
  EnemyAIView,
  MatchMove,
  SimulatedMatch,
  SimulationRules,
} from "./types.ts";

/** Copy tiles before resolving. A null seed leaves unknown refill cells empty.
 * Explicit sample seeds override all incoming RNG state and never advance the live game.
 * Combat projections copy pets separately before applying any rewards. */
export function simulateMatch(
  engine: SimulationRules,
  input: EnemyAIView,
  move: MatchMove,
  seed: number | null,
  frames: Frame[] | null = null,
): SimulatedMatch | null {
  const state = {
    ...input,
    board: input.board.map((tile) => tile && { ...tile }),
    seed: seed ?? 0,
  };
  const collected = engine.collectMove(state, frames, ...move, seed === null);
  if (!collected) return null;
  if (seed !== null) engine.movesForTurn(state, frames);
  return { state, collected, frames };
}
