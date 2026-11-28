import { dealDamage, ELEMENTS, type Element } from "./elements.ts";
export {
  elementMultiplier,
  matchupText,
  ELEMENTS,
  type Element,
} from "./elements.ts";

export const SPECIES = {
  gem: {
    name: "Gem",
    element: "normal",
    maxHp: 1000,
    atk: 115,
    skillType: "damage",
  },
  emberhorn: {
    name: "Emberhorn",
    element: "fire",
    maxHp: 1000,
    atk: 130,
    skillType: "damage",
  },
  coralfin: {
    name: "Coralfin",
    element: "water",
    maxHp: 800,
    atk: 100,
    skillType: "heal",
  },
  leafwing: {
    name: "Leafwing",
    element: "nature",
    maxHp: 1200,
    atk: 95,
    skillType: "shield",
  },
} as const;
export type Species = keyof typeof SPECIES;
export type CombatStats = {
  atk: number;
  maxHp: number;
  speed: number;
  critRateBp: number;
  critDamageBp: number;
  dodgeRateBp: number;
};
export type EquipmentBonus = {
  atkFlat: number;
  hpFlat: number;
  speedFlat: number;
  critRateBp: number;
  critDamageBp: number;
  dodgeRateBp: number;
};
export function combatStats(
  species: Species,
  gear: EquipmentBonus[] = [],
): CombatStats {
  const speed = { gem: 100, emberhorn: 104, coralfin: 97, leafwing: 90 };
  const stats = {
    atk: SPECIES[species].atk as number,
    maxHp: SPECIES[species].maxHp as number,
    speed: speed[species],
    critRateBp: 500,
    critDamageBp: 15000,
    dodgeRateBp: 0,
  };
  for (const item of gear) {
    stats.atk += item.atkFlat;
    stats.maxHp += item.hpFlat;
    stats.speed += item.speedFlat;
    stats.critRateBp += item.critRateBp;
    stats.critDamageBp += item.critDamageBp;
    stats.dodgeRateBp += item.dodgeRateBp;
  }
  stats.critRateBp = Math.min(10000, stats.critRateBp);
  stats.dodgeRateBp = Math.min(10000, stats.dodgeRateBp);
  return stats;
}
export type TeamBuild = Partial<Record<Species, CombatStats>>;
export function createHero(species: Species): Hero {
  const { name, element, maxHp, atk } = SPECIES[species];
  return {
    ...combatStats(species),
    species,
    name,
    element,
    hp: maxHp,
    maxHp,
    atk,
    guard: 0,
    mana: 18,
    usedSkill: false,
  };
}
export const SIZE = 7;
export const ACTIONS = ["attack", "heal", "guard", "mana", "rage"] as const;
export type ActionKind = (typeof ACTIONS)[number];
export type Special = "none" | "row" | "column" | "burst" | "prism";
export type Tile = { id: number; kind: ActionKind | "prism"; special: Special };
export type Board = (Tile | null)[];
export type Hero = CombatStats & {
  name: string;
  species: Species;
  element: Element;
  hp: number;
  maxHp: number;
  atk: number;
  guard: number;
  mana: number;
  usedSkill: boolean;
};
export type Enemy = {
  speed?: number;
  mana?: number;
  rage?: number;
  pattern?: "heavy" | "shield";
  element: Element;
  guard?: number;
  name: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  immortal?: boolean;
};
export const DUMMY_TIERS = {
  straw: { name: "Rank I · Straw", def: 0 },
  reinforced: { name: "Rank II · Reinforced", def: 30 },
  armored: { name: "Rank III · Armored", def: 60 },
} as const;
export const SPECIES_SKILLS = {
  gem: {
    normal: {
      name: "Crystal Tap",
      power: 1.6,
      description: "Deal 160% ATK to the selected target.",
    },
    ultimate: {
      name: "Crystal Rush",
      power: 3.2,
      description: "Deal 320% ATK to the selected target.",
    },
  },
  emberhorn: {
    normal: {
      name: "Fire Breath",
      power: 1.8,
      description: "Deal 180% ATK to the selected target.",
    },
    ultimate: {
      name: "Inferno Roar",
      power: 3.6,
      description: "Deal 360% ATK to the selected target.",
    },
  },
  coralfin: {
    normal: {
      name: "Healing Wave",
      power: 0.12,
      description: "Restore 12% max HP to every living pet.",
    },
    ultimate: {
      name: "Tidal Renewal",
      power: 0.24,
      description: "Restore 24% max HP to every living pet.",
    },
  },
  leafwing: {
    normal: {
      name: "Leaf Ward",
      power: 0.12,
      description: "Grant every living pet a shield equal to 12% max HP.",
    },
    ultimate: {
      name: "Verdant Aegis",
      power: 0.24,
      description: "Grant every living pet a shield equal to 24% max HP.",
    },
  },
} as const;
// Original practice API indexed the three training pets by their element.
export const PET_SKILLS = {
  fire: SPECIES_SKILLS.emberhorn,
  water: SPECIES_SKILLS.coralfin,
  nature: SPECIES_SKILLS.leafwing,
};
export const SWITCH_COOLDOWN_TURNS = 3;
export type PracticeOptions = {
  pets: Array<"normal" | "fire" | "water" | "nature">;
  targetElement?: Element;
  tier: keyof typeof DUMMY_TIERS;
  count: 1 | 2 | 3;
  hpPercent: 50 | 75 | 100;
  mana: 0 | 50 | 100;
  switchCooldown: boolean;
};
export type PracticeMetrics = {
  damage: number;
  healing: number;
  shield: number;
  blocked: number;
  mana: number;
  casts: number;
  completedTurns: number;
  turnDamage: number;
  lastTurnDamage: number;
};
export const DEFAULT_PRACTICE: PracticeOptions = {
  pets: ["fire", "water", "nature"],
  tier: "straw",
  count: 1,
  hpPercent: 75,
  mana: 50,
  switchCooldown: true,
};
export type Battle = {
  story?: boolean;
  enemyMoving?: boolean;
  board: Board;
  heroes: Hero[];
  enemies: Enemy[];
  actor: number;
  target: number;
  rage: number;
  switchCooldown: number;
  /** Next enemy to resolve after the player chooses a replacement. */
  pendingEnemyIndex?: number;
  turn: number;
  seed: number;
  nextId: number;
  status: "active" | "won" | "lost";
  practice?: { options: PracticeOptions; metrics: PracticeMetrics };
};
export type Effect = {
  kind: ActionKind | "enemy" | "expire" | "skill" | "shuffle";
  amount: number;
  target: number;
  text: string;
  blocked?: number;
};
export type Frame = {
  stage:
    | "deploy"
    | "swap"
    | "shuffle"
    | "clear"
    | "fall"
    | "action"
    | "enemy"
    | "ready"
    | "skill";
  collected?: [ActionKind, number][];
  state: Battle;
  removed: number[];
  effects: Effect[];
  ultimate?: boolean;
};
export type Outcome = {
  ok: boolean;
  state: Battle;
  frames: Frame[];
  reason?: string;
};
export type Match = { cells: number[]; special: Special };
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function random(state: Battle): number {
  let x = state.seed || 0x9e3779b9;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  state.seed = x >>> 0;
  return state.seed / 4294967296;
}
function tile(state: Battle, kind?: ActionKind): Tile {
  return {
    id: state.nextId++,
    kind: kind ?? ACTIONS[Math.floor(random(state) * ACTIONS.length)],
    special: "none",
  };
}
export function adjacent(a: number, b: number): boolean {
  return (
    Number.isInteger(a) &&
    Number.isInteger(b) &&
    a >= 0 &&
    b >= 0 &&
    a < SIZE * SIZE &&
    b < SIZE * SIZE &&
    Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)) +
      Math.abs((a % SIZE) - (b % SIZE)) ===
      1
  );
}
export function findMatches(board: Board): Match[] {
  const runs: { cells: number[]; axis: "row" | "column" }[] = [];
  for (const axis of ["row", "column"] as const) {
    for (let line = 0; line < SIZE; line++) {
      let start = 0;
      const at = (n: number) =>
        axis === "row" ? line * SIZE + n : n * SIZE + line;
      while (start < SIZE) {
        const kind = board[at(start)]?.kind;
        let end = start + 1;
        while (
          end < SIZE &&
          kind &&
          kind !== "prism" &&
          board[at(end)]?.kind === kind
        )
          end++;
        if (kind && kind !== "prism" && end - start >= 3)
          runs.push({
            cells: Array.from({ length: end - start }, (_, i) => at(start + i)),
            axis,
          });
        start = end;
      }
    }
  }
  const groups: (typeof runs)[] = [];
  for (const run of runs) {
    const linked = groups.filter((group) =>
      group.some((other) => other.cells.some((c) => run.cells.includes(c))),
    );
    const merged = [run, ...linked.flat()];
    linked.forEach((group) => groups.splice(groups.indexOf(group), 1));
    groups.push(merged);
  }
  return groups
    .map<Match>((group) => ({
      cells: [...new Set(group.flatMap((run) => run.cells))].sort(
        (a, b) => a - b,
      ),
      special: group.some((r) => r.cells.length >= 5)
        ? "prism"
        : new Set(group.map((r) => r.axis)).size > 1
          ? "burst"
          : (group.find((r) => r.cells.length >= 4)?.axis ?? "none"),
    }))
    .sort((a, b) => a.cells[0] - b.cells[0]);
}
function* playableSwaps(board: Board): Generator<[number, number]> {
  for (let a = 0; a < SIZE * SIZE; a++)
    for (const b of [a + 1, a + SIZE]) {
      if (!adjacent(a, b) || !board[a] || !board[b]) continue;
      if (board[a]!.kind === "prism" || board[b]!.kind === "prism") {
        yield [a, b];
        continue;
      }
      const copy = board.slice();
      [copy[a], copy[b]] = [copy[b], copy[a]];
      if (
        findMatches(copy).some(
          (match) => match.cells.includes(a) || match.cells.includes(b),
        )
      )
        yield [a, b];
    }
}

export function legalMoves(board: Board): [number, number][] {
  return [...playableSwaps(board)];
}

function swapCells(board: Board, a: number, b: number): void {
  [board[a], board[b]] = [board[b], board[a]];
}

// A full, settled board without a legal move has no Prism and has at least
// three of one kind. Slide three towards the top row using adjacent swaps.
// Undo the first swap that creates a match: that exact swap is now playable.
function arrangeOneMove(board: Board): void {
  const kind = ACTIONS.find(
    (action) => board.filter((gem) => gem?.kind === action).length >= 3,
  )!;
  for (let column = 0; column < 3; column++) {
    let at = board.findIndex((gem, i) => i >= column && gem?.kind === kind);
    while (at !== column) {
      const x = at % SIZE;
      const next = x === column ? at - SIZE : at + Math.sign(column - x);
      swapCells(board, at, next);
      if (findMatches(board).length) {
        swapCells(board, at, next);
        return;
      }
      at = next;
    }
  }
}

function movesForTurn(state: Battle, frames: Frame[]): [number, number][] {
  const board = state.board;
  const moves = legalMoves(board);
  if (moves.length) return moves;

  // Keep the board settled throughout the shuffle. The fallback also starts
  // from a settled layout, even for very uneven inventories.
  const ordinary = board.flatMap((gem, i) => gem?.special === "none" ? [i] : []);
  for (let n = ordinary.length - 1; n > 0; n--) {
    const i = ordinary[n];
    const j = ordinary[Math.floor(random(state) * (n + 1))];
    swapCells(board, i, j);
    if (findMatches(board).length) swapCells(board, i, j);
  }
  let available = legalMoves(board);
  if (!available.length) {
    arrangeOneMove(board);
    available = legalMoves(board);
  }
  snapshot(frames, state, "shuffle", [], [
    { kind: "shuffle", amount: 0, target: 0, text: "No moves left. Shuffling…" },
  ]);
  return available;
}

function freshBoard(state: Battle): void {
  for (let attempt = 0; attempt < 200; attempt++) {
    state.board = [];
    for (let i = 0; i < SIZE * SIZE; i++) {
      const choices = ACTIONS.filter(
        (kind) =>
          !(
            i % SIZE >= 2 &&
            state.board[i - 1]?.kind === kind &&
            state.board[i - 2]?.kind === kind
          ) &&
          !(
            i >= SIZE * 2 &&
            state.board[i - SIZE]?.kind === kind &&
            state.board[i - SIZE * 2]?.kind === kind
          ),
      );
      state.board.push(
        tile(state, choices[Math.floor(random(state) * choices.length)]),
      );
    }
    if (legalMoves(state.board).length) return;
  }
  arrangeOneMove(state.board);
}
export function createBattle(seed = 17011): Battle {
  const state: Battle = {
    seed: seed >>> 0,
    nextId: 1,
    board: [],
    actor: 0,
    target: 0,
    rage: 0,
    switchCooldown: 0,
    turn: 1,
    status: "active",
    heroes: (["emberhorn", "coralfin", "leafwing"] as const).map((species) => {
      const hero = createHero(species);
      hero.hp = hero.maxHp * (species === "leafwing" ? 0.75 : 0.7);
      return hero;
    }),
    enemies: [
      {
        name: "Gemling",
        element: "normal",
        hp: 750,
        maxHp: 750,
        atk: 42,
        def: 20,
      },
      {
        name: "Crystal Wisp",
        element: "normal",
        hp: 480,
        maxHp: 480,
        atk: 30,
        def: 10,
      },
    ],
  };
  freshBoard(state);
  return state;
}
export function createPractice(
  seed = 17011,
  options: PracticeOptions = DEFAULT_PRACTICE,
): Battle {
  if (
    !options.pets.length ||
    options.pets.length > 3 ||
    new Set(options.pets).size !== options.pets.length ||
    options.pets.some(
      (pet) => !["normal", "fire", "water", "nature"].includes(pet),
    ) ||
    (options.targetElement !== undefined &&
      !ELEMENTS.includes(options.targetElement)) ||
    !Object.prototype.hasOwnProperty.call(DUMMY_TIERS, options.tier) ||
    ![1, 2, 3].includes(options.count) ||
    ![50, 75, 100].includes(options.hpPercent) ||
    ![0, 50, 100].includes(options.mana) ||
    typeof options.switchCooldown !== "boolean"
  )
    throw new Error("Invalid practice options");
  const state = createBattle(seed);
  const available = [...state.heroes, createHero("gem")];
  state.heroes = options.pets.map((pet) => {
    const hero = available.find((h) => h.element === pet)!;
    return {
      ...hero,
      hp: Math.floor((hero.maxHp * options.hpPercent) / 100),
      mana: options.mana,
    };
  });
  const tier = DUMMY_TIERS[options.tier];
  state.enemies = Array.from({ length: options.count }, (_, i) => ({
    name: `Training Dummy ${i + 1}`,
    element: options.targetElement ?? "normal",
    // Finite sentinel survives JSON snapshots. Immortality is explicit, not Infinity.
    hp: 1,
    maxHp: 1,
    immortal: true,
    def: tier.def,
    atk: 0,
  }));
  state.practice = {
    options: clone(options),
    metrics: {
      damage: 0,
      healing: 0,
      shield: 0,
      blocked: 0,
      mana: 0,
      casts: 0,
      completedTurns: 0,
      turnDamage: 0,
      lastTurnDamage: 0,
    },
  };
  return state;
}
function finishDamage(state: Battle): string {
  if (state.enemies.every((e) => e.hp <= 0)) state.status = "won";
  return "";
}
function snapshot(
  frames: Frame[],
  state: Battle,
  stage: Frame["stage"],
  removed: number[] = [],
  effects: Effect[] = [],
  collected?: Map<ActionKind, number>,
): void {
  if (state.practice) {
    const m = state.practice.metrics;
    for (const e of effects) {
      if (e.kind === "attack" || e.kind === "skill") {
        m.damage += e.amount;
        m.turnDamage += e.amount;
      }
      if (e.kind === "heal") m.healing += e.amount;
      if (e.kind === "guard") m.shield += e.amount;
      if (e.kind === "mana") m.mana += e.amount;
      m.blocked += e.blocked ?? 0;
    }
  }
  frames.push({
    stage,
    state: clone(state),
    removed: [...removed],
    effects: clone(effects),
    ...(collected && { collected: [...collected] }),
  });
}
function focus(state: Battle): number {
  if (!state.enemies[state.target] || state.enemies[state.target].hp <= 0)
    state.target = state.enemies.findIndex((e) => e.hp > 0);
  return state.target;
}
function heroDamage(state: Battle, hero: Hero, power: number, target: Enemy) {
  const critical = state.story && random(state) * 10000 < hero.critRateBp;
  const hit = dealDamage(
    critical ? (power * hero.critDamageBp) / 10000 : power,
    hero.element,
    target,
  );
  if (critical) hit.matchup += " · Critical!";
  return hit;
}
function applyEffect(state: Battle, kind: ActionKind, count: number): Effect {
  const hero = state.heroes[state.actor];
  let amount = 0,
    target = state.actor,
    text = "";
  if (kind === "attack") {
    target = focus(state);
    const enemy = state.enemies[target];
    const hit = heroDamage(state, hero, (hero.atk * count) / 3, enemy);
    amount = hit.amount;
    text = `${hero.name}: ${amount} damage → ${enemy.name}${hit.matchup}`;
    text += finishDamage(state);
  } else if (kind === "heal") {
    amount = Math.min(
      hero.maxHp - hero.hp,
      Math.floor(hero.maxHp * count * 0.02),
    );
    hero.hp += amount;
    text = amount ? `${hero.name}: +${amount} HP` : `${hero.name}: HP is full`;
  } else if (kind === "guard") {
    amount = Math.min(
      Math.floor(hero.maxHp * 0.3) - hero.guard,
      Math.floor(hero.maxHp * count * 0.03),
    );
    hero.guard += amount;
    text = amount
      ? `${hero.name}: +${amount} shield`
      : `${hero.name}: Shield is full`;
  } else if (kind === "mana") {
    amount = Math.min(100 - hero.mana, count * 6);
    hero.mana += amount;
    text = amount
      ? `${hero.name}: +${amount} mana`
      : `${hero.name}: Mana is full`;
  } else {
    amount = Math.min(100 - state.rage, count * 8);
    state.rage += amount;
    text =
      state.rage === 100
        ? "Rage full · Ultimate ready"
        : `Team: +${amount} Rage`;
  }
  return { kind, amount, target, text };
}
function refill(state: Battle): void {
  const firstNewId = state.nextId;
  for (let col = 0; col < SIZE; col++) {
    const remaining: Tile[] = [];
    for (let row = SIZE - 1; row >= 0; row--)
      if (state.board[row * SIZE + col])
        remaining.push(state.board[row * SIZE + col]!);
    for (let row = SIZE - 1, n = 0; row >= 0; row--, n++)
      state.board[row * SIZE + col] = remaining[n] ?? tile(state);
  }

  const board = state.board;
  if (findMatches(board).length || !playableSwaps(board).next().done) return;

  const incoming = board.filter((gem): gem is Tile => !!gem && gem.id >= firstNewId);
  const start = Math.floor(random(state) * incoming.length);
  const color = Math.floor(random(state) * ACTIONS.length);
  for (let i = 0; i < incoming.length; i++) {
    const gem = incoming[(start + i) % incoming.length];
    const original = gem.kind;
    for (let j = 0; j < ACTIONS.length; j++) {
      const candidate = ACTIONS[(color + j) % ACTIONS.length];
      if (candidate === original) continue;
      gem.kind = candidate;
      if (!findMatches(board).length && !playableSwaps(board).next().done) return;
    }
    gem.kind = original;
  }
}
function clearWave(
  state: Battle,
  frames: Frame[],
  counts: Map<ActionKind, number>,
  groups: Match[],
  swapped: number[],
  initial: number[] = [],
): void {
  const removed = new Set(initial),
    protectedCells = new Set<number>();
  for (const group of groups) {
    group.cells.forEach((c) => removed.add(c));
    if (group.special === "none") continue;
    const candidates = [...swapped, ...group.cells].filter(
      (c) => group.cells.includes(c) && state.board[c]?.special === "none",
    );
    const at = candidates[0];
    if (at === undefined) continue;
    protectedCells.add(at);
    removed.delete(at);
    state.board[at] = {
      ...state.board[at]!,
      special: group.special,
      kind: group.special === "prism" ? "prism" : state.board[at]!.kind,
    };
  }
  const queue = [...removed],
    visited = new Set<number>();
  while (queue.length) {
    const at = queue.shift()!;
    if (visited.has(at) || protectedCells.has(at)) continue;
    visited.add(at);
    const current = state.board[at];
    if (!current || current.special === "none" || current.special === "prism")
      continue;
    const row = Math.floor(at / SIZE),
      col = at % SIZE;
    for (let i = 0; i < SIZE * SIZE; i++) {
      const r = Math.floor(i / SIZE),
        c = i % SIZE;
      if (
        (current.special === "row" && r === row) ||
        (current.special === "column" && c === col) ||
        (current.special === "burst" &&
          Math.abs(r - row) <= 1 &&
          Math.abs(c - col) <= 1)
      ) {
        if (!protectedCells.has(i) && !removed.has(i)) {
          removed.add(i);
          queue.push(i);
        }
      }
    }
  }
  [...removed]
    .sort((a, b) => a - b)
    .forEach((i) => {
      const tile = state.board[i];
      if (tile && tile.kind !== "prism") {
        const reward = tile.special === "burst" ? 2 : 1;
        counts.set(tile.kind, (counts.get(tile.kind) ?? 0) + reward);
      }
    });
  snapshot(frames, state, "clear", [...removed], [], counts);
  removed.forEach((i) => {
    state.board[i] = null;
  });
  refill(state);
  snapshot(frames, state, "fall");
}
export function enemyIntent(enemy: Enemy, turn: number) {
  if (!enemy.pattern) return "";
  const period = 3;
  const remaining = (period - (turn % period)) % period;
  const action = enemy.pattern === "shield" ? "Shield" : "Heavy strike";
  return remaining
    ? `${action} in ${remaining} turn${remaining === 1 ? "" : "s"}`
    : `${action} this turn`;
}

export const TURN_LIMIT_SECONDS = { practice: null, pve: 45, pvp: 45 } as const;

export function expireTurn(input: Battle): Outcome {
  if (
    input.practice ||
    input.status !== "active" ||
    input.pendingEnemyIndex !== undefined
  )
    return {
      ok: false,
      state: input,
      frames: [],
      reason: "No timed turn is active.",
    };
  const state = clone(input);
  const frames: Frame[] = [];
  enemyTurn(state, frames, 0, false);
  return { ok: true, state, frames };
}

function enemyMatch(
  state: Battle,
  frames: Frame[],
  enemy: Enemy,
  incoming?: number,
) {
  state.enemyMoving = true;
  const moves = movesForTurn(state, frames);
  // Rank only visible matches. Refill and cascades are resolved after the choice.
  const priority = (move: [number, number]) => {
    const [a, b] = move,
      board = state.board.slice();
    [board[a], board[b]] = [board[b], board[a]];
    const prism = move.find((i) => board[i]?.kind === "prism");
    const cells =
      prism === undefined
        ? findMatches(board).flatMap((m) => m.cells)
        : prismTargets(board, board[prism === a ? b : a]!.kind);
    return [...new Set(cells)].reduce(
      (total, i) =>
        total +
        (board[i]?.kind === "attack"
          ? 4
          : board[i]?.kind === "heal" && enemy.hp < enemy.maxHp
            ? 3
            : 1),
      0,
    );
  };
  const best = moves
    .map((move) => ({ move, score: priority(move) }))
    .sort((a, b) => b.score - a.score)[0];
  const collected = collectMove(state, frames, ...best.move);
  if (!collected) throw new Error("Enemy move could not resolve");
  if (incoming !== undefined) {
    state.actor = incoming;
    snapshot(frames, state, "deploy");
  }
  const hero = state.heroes[state.actor];
  const special = state.turn % 3 === 0;
  enemy.guard =
    special && enemy.pattern === "shield" ? Math.round(enemy.maxHp * 0.12) : 0;
  for (const [kind, count] of collected) {
    let amount = 0;
    let text: string;
    if (kind === "attack") {
      let power = (enemy.atk * count) / 3;
      if (special && enemy.pattern === "heavy") power *= 1.6;
      if ((enemy.rage ?? 0) >= 100) {
        power *= 2;
        enemy.rage = 0;
      } else if ((enemy.mana ?? 0) >= 40) {
        power *= 1.4;
        enemy.mana! -= 40;
      }
      if (random(state) * 10000 < hero.dodgeRateBp)
        text = hero.name + " dodged!";
      else {
        const hit = dealDamage(power, enemy.element, hero);
        amount = hit.amount;
        text =
          enemy.name + ": " + hero.name + " -" + amount + " HP" + hit.matchup;
      }
    } else if (kind === "heal") {
      amount = Math.min(
        enemy.maxHp - enemy.hp,
        Math.floor(enemy.maxHp * count * 0.02),
      );
      enemy.hp += amount;
      text = enemy.name + ": +" + amount + " HP";
    } else if (kind === "guard") {
      amount = Math.min(
        Math.floor(enemy.maxHp * 0.3) - (enemy.guard ?? 0),
        Math.floor(enemy.maxHp * count * 0.03),
      );
      enemy.guard = (enemy.guard ?? 0) + amount;
      text = enemy.name + ": +" + amount + " shield";
    } else {
      const old = enemy[kind] ?? 0;
      enemy[kind] = Math.min(100, old + count * (kind === "mana" ? 6 : 8));
      amount = enemy[kind]! - old;
      text = enemy.name + ": +" + amount + " " + kind;
    }
    snapshot(
      frames,
      state,
      "enemy",
      [],
      [
        {
          kind: kind === "attack" ? "enemy" : kind,
          target: kind === "attack" ? state.actor : 0,
          amount,
          text,
        },
      ],
    );
  }
  delete state.enemyMoving;
}

export function openingInitiative(state: Battle): Outcome | undefined {
  const foe = state.enemies[0];
  const speed = foe.speed ?? 100;
  const lead = state.heroes[state.actor].speed;
  if (lead > speed || (lead === speed && random(state) < 0.5)) return;
  const frames: Frame[] = [];
  state.enemyMoving = true;
  snapshot(frames, state, "ready");
  enemyTurn(state, frames, 0, false, undefined, true);
  return { ok: true, state, frames };
}

function enemyTurn(
  state: Battle,
  frames: Frame[],
  start = 0,
  countMatchingTurn = true,
  incoming?: number,
  opener = false,
): void {
  const effects: Effect[] = [];
  for (let index = start; index < state.enemies.length; index++) {
    const enemy = state.enemies[index];
    if (state.practice || enemy.hp <= 0 || enemy.atk <= 0) continue;
    if (state.story) enemyMatch(state, frames, enemy, incoming);
    else {
      const hero = state.heroes[state.actor];
      const special = state.turn % 3 === 0;
      if (enemy.pattern === "shield")
        enemy.guard = special ? Math.round(enemy.maxHp * 0.12) : 0;
      const power =
        special && enemy.pattern === "heavy"
          ? Math.round(enemy.atk * 1.6)
          : enemy.atk;
      const {
        amount,
        blocked: absorbed,
        matchup,
      } = dealDamage(power, enemy.element, hero);
      effects.push({
        kind: "enemy",
        target: state.actor,
        amount,
        blocked: absorbed,
        text: `${enemy.name}: ${absorbed ? `shield blocked ${absorbed}, ` : ""}−${amount} HP ${hero.name}${matchup}`,
      });
    }
    const hero = state.heroes[state.actor];
    if (hero.hp === 0) {
      const living = state.heroes.filter((h) => h.hp > 0);
      if (!living.length || state.turn >= 20) break;
      snapshot(frames, state, "enemy", [], effects.splice(0));
      if (living.length > 1) {
        state.pendingEnemyIndex = index + 1;
        return;
      }
      state.actor = state.heroes.indexOf(living[0]);
      state.switchCooldown = SWITCH_COOLDOWN_TURNS;
      countMatchingTurn = false;
    }
  }
  if (effects.length || state.practice)
    snapshot(frames, state, "enemy", [], effects);
  const expired: Effect[] = [];
  state.heroes.forEach((hero, target) => {
    if (hero.guard)
      expired.push({
        kind: "expire",
        target,
        amount: hero.guard,
        text: `${hero.name}: shield expired`,
      });
    hero.guard = 0;
    hero.usedSkill = false;
  });
  if (state.practice) {
    const m = state.practice.metrics;
    m.completedTurns++;
    m.lastTurnDamage = m.turnDamage;
    m.turnDamage = 0;
  }
  if (
    state.heroes.every((h) => h.hp <= 0) ||
    (!state.practice && state.turn >= 20)
  )
    state.status = "lost";
  if (state.status === "active") {
    if (!opener) state.turn++;
    if (countMatchingTurn)
      state.switchCooldown = Math.max(0, state.switchCooldown - 1);
    focus(state);
    movesForTurn(state, frames);
  }
  snapshot(frames, state, "ready", [], expired);
}
export function prismTargets(board: Board, kind: Tile["kind"]): number[] {
  return board.flatMap((tile, i) =>
    tile && (kind === "prism" || tile.kind === kind) ? [i] : [],
  );
}
function collectMove(state: Battle, frames: Frame[], a: number, b: number) {
  [state.board[a], state.board[b]] = [state.board[b], state.board[a]];
  const prism = [a, b].find((i) => state.board[i]?.kind === "prism");
  const groups = findMatches(state.board);
  if (
    prism === undefined &&
    !groups.some((g) => g.cells.includes(a) || g.cells.includes(b))
  )
    return null;
  snapshot(frames, state, "swap");
  const collected = new Map<ActionKind, number>();
  if (prism !== undefined) {
    const other = state.board[prism === a ? b : a]?.kind;
    const cells = other ? prismTargets(state.board, other) : [];
    clearWave(state, frames, collected, [], [], [...cells, prism]);
  } else clearWave(state, frames, collected, groups, [b, a]);
  for (let cascade = 0; ; cascade++) {
    const next = findMatches(state.board);
    if (!next.length) break;
    if (cascade >= 100) return null;
    clearWave(state, frames, collected, next, []);
  }
  return collected;
}
export function swapTiles(input: Battle, a: number, b: number): Outcome {
  const reject = (reason: string): Outcome => ({
    ok: false,
    state: input,
    frames: [],
    reason,
  });
  if (input.status !== "active") return reject("The battle has ended.");
  if (!adjacent(a, b))
    return reject("Choose two adjacent tiles in a row or column.");
  if (!input.heroes[input.actor] || input.heroes[input.actor].hp <= 0)
    return reject("Choose a living pet.");
  const state = clone(input),
    frames: Frame[] = [];
  const collected = collectMove(state, frames, a, b);
  if (!collected) return reject("No match · your turn is preserved.");
  for (const [kind, count] of collected) {
    snapshot(frames, state, "action", [], [applyEffect(state, kind, count)]);
  }
  if (state.status === "active") enemyTurn(state, frames);
  else snapshot(frames, state, "ready");
  return { ok: true, state, frames };
}
export function switchHero(input: Battle, actor: number): Outcome {
  const reject = (reason: string): Outcome => ({
    ok: false,
    state: input,
    frames: [],
    reason,
  });
  if (
    input.status !== "active" ||
    !Number.isInteger(actor) ||
    !input.heroes[actor] ||
    input.heroes[actor].hp <= 0
  )
    return reject("Choose a living pet.");
  if (actor === input.actor) return reject("This pet is already active.");
  const cooldownEnabled = input.practice?.options.switchCooldown ?? true;
  if (
    input.pendingEnemyIndex === undefined &&
    cooldownEnabled &&
    input.switchCooldown > 0
  )
    return reject(
      `Switch available after ${input.switchCooldown} more turn${input.switchCooldown === 1 ? "" : "s"}.`,
    );
  const state = clone(input);
  if (state.story && state.pendingEnemyIndex === undefined) {
    const frames: Frame[] = [];
    state.switchCooldown = SWITCH_COOLDOWN_TURNS;
    enemyTurn(state, frames, 0, false, actor);
    return { ok: true, state, frames };
  }
  state.actor = actor;
  state.switchCooldown = cooldownEnabled ? SWITCH_COOLDOWN_TURNS : 0;
  const frames: Frame[] = [];
  if (state.pendingEnemyIndex !== undefined) {
    const next = state.pendingEnemyIndex;
    delete state.pendingEnemyIndex;
    snapshot(frames, state, "ready");
    enemyTurn(state, frames, next, false);
  }
  return { ok: true, state, frames };
}

/** Practice-only toggle; changing it never resets the board, stats or turn. */
export function setPracticeSwitchCooldown(
  input: Battle,
  enabled: boolean,
): Battle {
  if (!input.practice || typeof enabled !== "boolean")
    throw new Error("Practice settings required");
  const state = clone(input);
  state.practice!.options.switchCooldown = enabled;
  if (!enabled) state.switchCooldown = 0;
  return state;
}

export function useSkill(input: Battle, actor: number): Outcome {
  return castSkill(input, actor, false);
}
export function useUltimate(input: Battle, actor = input.actor): Outcome {
  return castSkill(input, actor, true);
}
function castSkill(input: Battle, actor: number, ultimate: boolean): Outcome {
  const hero = input.heroes[actor];
  const reject = (reason: string): Outcome => ({
    ok: false,
    state: input,
    frames: [],
    reason,
  });
  if (input.status !== "active" || !hero || hero.hp <= 0)
    return reject("This pet cannot use a skill.");
  if (actor !== input.actor)
    return reject("Only the active pet can use skills.");
  if (ultimate && (actor !== input.actor || input.rage < 100))
    return reject("The active pet needs 100 Rage to use an Ultimate.");
  if (!ultimate && (hero.mana < 40 || hero.usedSkill))
    return reject("Requires 40 mana; one regular skill per pet each turn.");
  const state = clone(input),
    frames: Frame[] = [],
    h = state.heroes[actor];
  if (ultimate) state.rage = 0;
  else {
    h.mana -= 40;
    h.usedSkill = true;
  }
  const skill = SPECIES_SKILLS[h.species][ultimate ? "ultimate" : "normal"];
  if (state.practice) state.practice.metrics.casts++;
  const effects: Effect[] = [];
  if (SPECIES[h.species].skillType === "damage") {
    const target = focus(state),
      e = state.enemies[target];
    const { amount, blocked, matchup } = heroDamage(
      state,
      h,
      h.atk * skill.power,
      e,
    );
    effects.push({
      kind: "skill",
      target,
      amount,
      blocked,
      text: `${skill.name}: ${amount} damage → ${e.name}${matchup}${finishDamage(state)}`,
    });
  } else
    state.heroes.forEach((ally, target) => {
      if (ally.hp <= 0) return;
      const heal = SPECIES[h.species].skillType === "heal";
      const amount = heal
        ? Math.min(ally.maxHp - ally.hp, Math.floor(ally.maxHp * skill.power))
        : Math.min(
            Math.floor(ally.maxHp * 0.3) - ally.guard,
            Math.floor(ally.maxHp * skill.power),
          );
      if (heal) ally.hp += amount;
      else ally.guard += amount;
      effects.push({
        kind: heal ? "heal" : "guard",
        target,
        amount,
        text: `${skill.name} → ${ally.name}: +${amount} ${heal ? "HP" : "shield"}`,
      });
    });
  snapshot(frames, state, "skill", [], effects);
  if (ultimate) frames[0].ultimate = true;
  return { ok: true, state, frames };
}

/** Fixed practice setups are explicit fixtures, never injected into a live match. */
export function createLesson(
  kind: ActionKind | "row" | "column" | "burst" | "prism",
): { state: Battle; move: [number, number] } {
  const state = createBattle(7021);
  for (let i = 0; i < SIZE * SIZE; i++)
    state.board[i] = tile(
      state,
      ACTIONS[((i % SIZE) + Math.floor(i / SIZE) * 2) % ACTIONS.length],
    );
  const place = (i: number, action: ActionKind, special: Special = "none") => {
    state.board[i] = { ...tile(state, action), special };
  };
  if (kind === "prism") {
    state.board[23] = { id: state.nextId++, kind: "prism", special: "prism" };
    place(24, "mana");
    return { state, move: [23, 24] };
  }
  const action = ACTIONS.includes(kind as ActionKind)
    ? (kind as ActionKind)
    : "attack";
  place(22, action);
  place(23, action);
  place(24, action === "heal" ? "mana" : "heal");
  place(31, action);
  if (kind === "row" || kind === "column" || kind === "burst")
    place(22, action, kind);
  if (kind === "rage") state.rage = 80;
  return { state, move: [31, 24] };
}
