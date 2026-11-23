import {
  createBattle,
  createHero,
  swapTiles,
  switchHero,
  useSkill,
  useUltimate,
  type Battle,
  type Species,
  type Element,
} from "./index.ts";

export const OPENING = [
  {
    title: "First footprints",
    enemy: "Sprout Drake",
    sprite: "sprout-drake",
    element: "nature",
    hp: 320,
    atk: 35,
    seed: 17011,
    hint: "Match swords with Gem. Normal attacks are neutral against every element.",
  },
  {
    title: "Mossy clearing",
    enemy: "Brookbell Frog",
    sprite: "brookbell-frog",
    element: "water",
    hp: 480,
    atk: 48,
    seed: 19073,
    hint: "Switch from Gem to Leafwing. Nature has an advantage against this Water foe.",
  },
] as const satisfies ReadonlyArray<{
  title: string;
  enemy: string;
  sprite: string;
  element: Element;
  hp: number;
  atk: number;
  seed: number;
  hint: string;
}>;

export function createOpeningBattle(stage: number, team: Species[]): Battle {
  const encounter = OPENING[stage - 1];
  if (!encounter || !team.length || team.length > 3)
    throw new Error("Invalid opening encounter");
  const state = createBattle(encounter.seed);
  state.heroes = team.map(createHero);
  state.enemies = [
    {
      name: encounter.enemy,
      element: encounter.element,
      hp: encounter.hp,
      maxHp: encounter.hp,
      atk: encounter.atk,
      def: 0,
    },
  ];
  return state;
}
export type OpeningMove =
  ["swap", number, number] | ["switch", number] | ["skill"] | ["ultimate"];
export function applyOpeningMove(state: Battle, move: OpeningMove) {
  switch (move[0]) {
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
export function winsOpening(
  stage: number,
  team: Species[],
  moves: unknown,
): boolean {
  if (!Array.isArray(moves) || moves.length > 160) return false;
  let state = createOpeningBattle(stage, team);
  for (const move of moves) {
    if (!Array.isArray(move)) return false;
    const [kind, ...values] = move;
    const length =
      kind === "swap"
        ? 2
        : kind === "switch"
          ? 1
          : kind === "skill" || kind === "ultimate"
            ? 0
            : -1;
    if (
      values.length !== length ||
      !values.every((n) => Number.isInteger(n) && n >= 0 && n < 49)
    )
      return false;
    const result = applyOpeningMove(state, move as OpeningMove);
    if (!result.ok) return false;
    state = result.state;
  }
  return state.status === "won";
}
