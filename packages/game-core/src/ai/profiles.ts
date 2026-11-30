import type { EnemyAIProfile, MatchAI } from "./types.ts";

// Common random numbers make candidate comparisons repeatable and independent of
// the live battle RNG. Keep ordering stable because victory verification replays AI.
export const ENEMY_MATCH_SAMPLES = [
  0x02b125af, 0xc130ab71, 0x65f02eb3,
] as const;
export const MOSSBACK_REPLY_WEIGHT = 0.35;
export const AI_PROFILES: Readonly<Record<MatchAI, EnemyAIProfile>> = {
  B: { candidateLimit: 1, sampleSeeds: [], replyWeight: 0 },
  C: {
    candidateLimit: 3,
    sampleSeeds: ENEMY_MATCH_SAMPLES,
    replyWeight: MOSSBACK_REPLY_WEIGHT,
  },
};
