import {
  createBattle,
  createHero,
  swapTiles,
  expireTurn,
  switchHero,
  useSkill,
  useUltimate,
  openingInitiative,
  type TeamBuild,
  type Outcome,
  type Battle,
  type Species,
} from "../index.ts";

export {
  campaignEncounters as OPENING,
  type StoryEncounter,
} from "./campaign.ts";
import {
  campaignEncounters as OPENING,
  type StoryEncounter,
} from "./campaign.ts";

export function createOpeningBattle(
  stage: number,
  team: Species[],
  builds?: TeamBuild,
  seed?: number,
): Battle {
  const encounter = OPENING[stage - 1];
  if (!encounter || !team.length || team.length > 3)
    throw new Error("Invalid opening encounter");
  return createStoryBattle(encounter, team, builds, undefined, seed);
}

export function createStoryBattle(
  encounter: StoryEncounter,
  team: Species[],
  builds?: TeamBuild,
  onOpening?: (turn: Outcome) => void,
  seed = encounter.seed,
): Battle {
  // The caller owns the initial seed. The encounter default preserves old
  // battle tickets and authored fixtures. RNG remains deterministic for replay.
  const state = createBattle(seed);
  state.story = true;
  state.heroes = team.map((species) => {
    const hero = createHero(species);
    const stats = builds?.[species];
    return stats ? { ...hero, ...stats, hp: stats.maxHp } : hero;
  });
  state.enemies = [
    {
      name: encounter.enemy,
      element: encounter.element,
      hp: encounter.hp,
      maxHp: encounter.hp,
      atk: encounter.atk,
      def: 0,
      speed: encounter.speed ?? 88 + encounter.stage * 3,
      pattern: encounter.pattern,
      matchAI: encounter.matchAI,
    },
  ];
  const first = openingInitiative(state);
  if (first) onOpening?.(first);
  return state;
}
export type OpeningMove =
  | ["swap", number, number]
  | ["switch", number]
  | ["skill"]
  | ["ultimate"]
  | ["timeout"];
export function applyOpeningMove(state: Battle, move: OpeningMove) {
  switch (move[0]) {
    case "timeout":
      return expireTurn(state);
    case "swap":
      return swapTiles(state, move[1], move[2]);
    case "switch":
      return switchHero(state, move[1]);
    case "skill":
      return useSkill(state, state.actor);
    case "ultimate":
      return useUltimate(state);
  }
}
export function replayOpeningVictory(
  stage: number,
  team: Species[],
  moves: unknown,
  builds?: TeamBuild,
  seed?: number,
): Battle | undefined {
  if (!Array.isArray(moves) || moves.length > 160) return;
  let state = createOpeningBattle(stage, team, builds, seed);
  for (const move of moves) {
    if (!Array.isArray(move)) return;
    const [kind, ...values] = move;
    const length =
      kind === "swap"
        ? 2
        : kind === "switch"
          ? 1
          : kind === "skill" || kind === "ultimate" || kind === "timeout"
            ? 0
            : -1;
    if (
      values.length !== length ||
      !values.every((n) => Number.isInteger(n) && n >= 0 && n < 49)
    )
      return;
    const result = applyOpeningMove(state, move as OpeningMove);
    if (!result.ok) return;
    state = result.state;
  }
  if (state.status === "won") return state;
}

export function winsOpening(
  ...args: Parameters<typeof replayOpeningVictory>
): boolean {
  return replayOpeningVictory(...args) !== undefined;
}
