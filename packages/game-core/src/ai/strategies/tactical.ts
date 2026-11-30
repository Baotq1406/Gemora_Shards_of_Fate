import type { EnemyStrategy } from "../types.ts";
import { visibleCandidates } from "./greedy.ts";

/** Shallow sampled search: enemy swap, hypothetical refill, visible player reply.
 * Reserve a defensive candidate before sampling. Replies use player utility, so
 * this is a tactical approximation rather than an exhaustive minimax tree. */
export const tacticalStrategy: EnemyStrategy = (context, profile) => {
  const rows = visibleCandidates(context);
  const candidates = rows.slice(0, profile.candidateLimit);
  if (!candidates.length) throw new Error("No enemy match available");
  // Reserve one slot for a lower-scoring move if it removes a visible reply
  // threat. Grade the final candidates on full sampled boards.
  let defensive = rows[0];
  let lowestRisk = Infinity;
  for (const candidate of rows) {
    const risk = context.evaluate(candidate.test, true).risk;
    if (risk < lowestRisk) {
      lowestRisk = risk;
      defensive = candidate;
    }
  }
  if (!candidates.includes(defensive))
    candidates[candidates.length - 1] = defensive;
  for (const { row } of candidates) {
    row.samples = profile.sampleSeeds.flatMap((seed) => {
      const test = context.simulate(row.move, seed);
      if (!test) return [];
      const { own, risk, reply } = context.evaluate(test, true);
      return [{ own, risk, reply }];
    });
    if (row.samples.length)
      row.score =
        row.samples.reduce(
          (total, sample) =>
            total + sample.own - profile.replyWeight * sample.risk,
          0,
        ) / row.samples.length;
  }
  candidates.sort(
    (a, b) => b.row.score - a.row.score || b.row.visible - a.row.visible,
  );
  return { selected: candidates[0].row.move, rows: rows.map(({ row }) => row) };
};
