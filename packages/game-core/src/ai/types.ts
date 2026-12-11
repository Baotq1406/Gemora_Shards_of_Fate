import type { EnemyCast } from "../campaign/enemy-skills.ts";
import type {
  ActionKind,
  Battle,
  Board,
  Effect,
  Enemy,
  Frame,
  Hero,
} from "../index.ts";

/** Search receives public combat data. The live refill RNG is removed at the entry point. */
export type EnemyAIView = Readonly<Omit<Battle, "seed">>;
export type MatchMove = [number, number];
export type GemCounts = ReadonlyMap<ActionKind, number>;
export type MatchAI = "B" | "C";
export type SimulatedMatch = {
  state: Battle;
  collected: GemCounts;
  frames: Frame[] | null;
};
export type PlayerReply = { move: MatchMove; score: number } | null;
export type MoveEvaluation = {
  own: number;
  risk: number;
  reply: PlayerReply;
  effects: Effect[];
};
export type ScoredMove = {
  move: MatchMove;
  visible: number;
  effects: Effect[];
  samples: Omit<MoveEvaluation, "effects">[];
  score: number;
};
export type Candidate = { test: SimulatedMatch; row: ScoredMove };
export type SearchContext = {
  moves: MatchMove[];
  simulate: (move: MatchMove, seed: number | null) => SimulatedMatch | null;
  evaluate: (test: SimulatedMatch, reply: boolean) => MoveEvaluation;
};
export type SearchOptions = {
  enemy?: number;
  actor?: number;
  moves?: MatchMove[];
  replyWeight?: number;
};
export type EnemyStrategy = (
  context: SearchContext,
  profile: EnemyAIProfile,
) => {
  selected: MatchMove;
  rows: ScoredMove[];
};
export type EnemyAIProfile = {
  candidateLimit: number;
  sampleSeeds: readonly number[];
  replyWeight: number;
};

/** Adapter to the actual game rules. AI modules have no runtime dependency on index.ts.
 * Resolvers may mutate only the simulation copies passed to these functions. */
export type SimulationRules = {
  collectMove: (
    state: Battle,
    frames: Frame[] | null,
    a: number,
    b: number,
    visibleOnly?: boolean,
  ) => Map<ActionKind, number> | null;
  movesForTurn: (state: Battle, frames: Frame[] | null) => MatchMove[];
  legalMoves: (board: Board) => MatchMove[];
  prepareEnemyGuard: (enemy: Enemy, special: boolean) => void;
  resolveEnemyPayout: (
    state: Battle | undefined,
    enemy: Enemy,
    hero: Hero,
    actor: number,
    special: boolean,
    collected: GemCounts,
    dodged: (kind: "skill" | "attack") => boolean,
    emit: (effects: Effect[], cast?: EnemyCast) => void,
  ) => void;
  applyMatchRewards: (
    state: Battle,
    collected: GemCounts,
    emit?: (effects: Effect[]) => void,
    critical?: boolean,
  ) => void;
};
