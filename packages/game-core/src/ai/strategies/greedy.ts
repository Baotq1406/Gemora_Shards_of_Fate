import type {
  Candidate,
  EnemyStrategy,
  ScoredMove,
  SearchContext,
} from "../types.ts";

/** Include cascades made from visible tiles, leaving all incoming tiles unknown.
 * legalMoves enumerates coordinates consistently, so equal scores replay identically. */
export function visibleCandidates(context: SearchContext): Candidate[] {
  const rows = context.moves.flatMap((move) => {
    const test = context.simulate(move, null);
    if (!test) return [];
    const value = context.evaluate(test, false);
    const row: ScoredMove = {
      move,
      visible: value.own,
      effects: value.effects,
      samples: [],
      score: value.own,
    };
    return [{ test, row }];
  });
  return rows.sort((a, b) => b.row.visible - a.row.visible);
}

export const greedyStrategy: EnemyStrategy = (context) => {
  const candidates = visibleCandidates(context);
  const selected = candidates[0]?.row.move;
  if (!selected) throw new Error("No enemy match available");
  return { selected, rows: candidates.map(({ row }) => row) };
};
