import {
  createBattle,
  createHero,
  swapTiles,
  expireTurn,
  switchHero,
  useSkill,
  useUltimate,
  openingInitiative,
  PET_SKILL_RULES,
  ENEMY_SKILL_RULES,
  WOODS_BALANCE_RULES,
  usesPetSkills,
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
  legacyEncounter,
  originalSkillEncounters,
  campaignEncounters as OPENING,
  type StoryEncounter,
} from "./campaign.ts";
import { usesEnemySkills } from "../combat/status-effects.ts";

/** Use the ticket's stat block for both the playable client and server replay.
 * Custom story battles own their own stats and do not need a roster lookup. */
export function openingEncounter(stage: number, rules?: number) {
  const encounter = OPENING[stage - 1];
  if (!encounter) throw new Error("Invalid opening encounter");
  if (rules === WOODS_BALANCE_RULES) return encounter;
  const original = originalSkillEncounters[stage - 1];
  return rules === ENEMY_SKILL_RULES ? original : legacyEncounter(original);
}

export function createOpeningBattle(
  stage: number,
  team: Species[],
  builds?: TeamBuild,
  seed?: number,
  rules?: number,
): Battle {
  const encounter = openingEncounter(stage, rules);
  if (!team.length || team.length > 3)
    throw new Error("Invalid opening encounter");
  return createStoryBattle(encounter, team, builds, undefined, seed, rules);
}

export function createStoryBattle(
  encounter: StoryEncounter,
  team: Species[],
  builds?: TeamBuild,
  onOpening?: (turn: Outcome) => void,
  seed = encounter.seed,
  rules?: number,
): Battle {
  // The caller owns the initial seed. The encounter default preserves old
  // battle tickets and authored fixtures. RNG remains deterministic for replay.
  const state = createBattle(seed);
  state.story = true;
  if (
    rules !== undefined &&
    rules !== 1 &&
    rules !== 2 &&
    rules !== ENEMY_SKILL_RULES &&
    rules !== WOODS_BALANCE_RULES &&
    rules !== PET_SKILL_RULES
  )
    throw new Error("Unsupported battle rules. Start the encounter again.");
  if (usesPetSkills({ rules })) state.rules = rules;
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
      ...(usesEnemySkills(state) && encounter.kit
        ? {
            kit: encounter.kit,
            mana: encounter.startingMana ?? 18,
            rage: encounter.startingRage ?? 0,
          }
        : {}),
      ...(usesPetSkills(state) && encounter.executeImmune
        ? { executeImmune: true }
        : {}),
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
  rules?: number,
): Battle | undefined {
  if (!Array.isArray(moves) || moves.length > 160) return;
  let state = createOpeningBattle(stage, team, builds, seed, rules);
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
