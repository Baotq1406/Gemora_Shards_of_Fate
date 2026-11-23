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
export function createHero(species: Species): Hero {
  const { name, element, maxHp, atk } = SPECIES[species];
  return {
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
export type Hero = {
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
  board: Board;
  heroes: Hero[];
  enemies: Enemy[];
  actor: number;
  target: number;
  rage: number;
  switchCooldown: number;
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
  stage: "swap" | "clear" | "fall" | "enemy" | "ready" | "skill";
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
export function legalMoves(board: Board): [number, number][] {
  const moves: [number, number][] = [];
  for (let a = 0; a < SIZE * SIZE; a++)
    for (const b of [a + 1, a + SIZE]) {
      if (!adjacent(a, b) || !board[a] || !board[b]) continue;
      if (board[a]!.kind === "prism" || board[b]!.kind === "prism") {
        moves.push([a, b]);
        continue;
      }
      const copy = board.slice();
      [copy[a], copy[b]] = [copy[b], copy[a]];
      if (
        findMatches(copy).some(
          (match) => match.cells.includes(a) || match.cells.includes(b),
        )
      )
        moves.push([a, b]);
    }
  return moves;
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
  throw new Error("Unable to generate a playable board");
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
  });
}
function focus(state: Battle): number {
  if (!state.enemies[state.target] || state.enemies[state.target].hp <= 0)
    state.target = state.enemies.findIndex((e) => e.hp > 0);
  return state.target;
}
function applyEffect(state: Battle, kind: ActionKind, count: number): Effect {
  const hero = state.heroes[state.actor];
  let amount = 0,
    target = state.actor,
    text = "";
  if (kind === "attack") {
    target = focus(state);
    const enemy = state.enemies[target];
    const hit = dealDamage((hero.atk * count) / 3, hero.element, enemy);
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
  for (let col = 0; col < SIZE; col++) {
    const remaining: Tile[] = [];
    for (let row = SIZE - 1; row >= 0; row--)
      if (state.board[row * SIZE + col])
        remaining.push(state.board[row * SIZE + col]!);
    for (let row = SIZE - 1, n = 0; row >= 0; row--, n++)
      state.board[row * SIZE + col] = remaining[n] ?? tile(state);
  }
}
function clearWave(
  state: Battle,
  frames: Frame[],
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
  const counts = new Map<ActionKind, number>();
  [...removed]
    .sort((a, b) => a - b)
    .forEach((i) => {
      const kind = state.board[i]?.kind;
      if (kind && kind !== "prism")
        counts.set(kind, (counts.get(kind) ?? 0) + 1);
    });
  const effects: Effect[] = [];
  for (const [kind, count] of counts) {
    if (state.status !== "active") break;
    effects.push(applyEffect(state, kind, count));
  }
  snapshot(frames, state, "clear", [...removed], effects);
  removed.forEach((i) => {
    state.board[i] = null;
  });
  refill(state);
  snapshot(frames, state, "fall");
}
function enemyTurn(state: Battle, frames: Frame[]): void {
  const effects: Effect[] = [];
  for (const enemy of state.enemies.filter(
    (e) => !state.practice && e.hp > 0 && e.atk > 0,
  )) {
    if (state.heroes[state.actor].hp <= 0)
      state.actor = state.heroes.findIndex((h) => h.hp > 0);
    if (state.actor < 0) {
      state.actor = 0;
      state.status = "lost";
      break;
    }
    const hero = state.heroes[state.actor];
    const {
      amount,
      blocked: absorbed,
      matchup,
    } = dealDamage(enemy.atk, enemy.element, hero);
    effects.push({
      kind: "enemy",
      target: state.actor,
      amount,
      blocked: absorbed,
      text: `${enemy.name}: ${absorbed ? `shield blocked ${absorbed}, ` : ""}−${amount} HP ${hero.name}${matchup}`,
    });
  }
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
    state.turn++;
    state.switchCooldown = Math.max(0, state.switchCooldown - 1);
    if (state.heroes[state.actor].hp <= 0)
      state.actor = state.heroes.findIndex((h) => h.hp > 0);
    focus(state);
    if (!legalMoves(state.board).length) {
      freshBoard(state);
      expired.push({
        kind: "shuffle",
        amount: 0,
        target: 0,
        text: "No moves left · board reshuffled",
      });
    }
  }
  snapshot(frames, state, "ready", [], expired);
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
  [state.board[a], state.board[b]] = [state.board[b], state.board[a]];
  const prism = [a, b].find((i) => state.board[i]?.kind === "prism");
  const groups = findMatches(state.board);
  if (
    prism === undefined &&
    !groups.some((g) => g.cells.includes(a) || g.cells.includes(b))
  )
    return reject("No match · your turn is preserved.");
  snapshot(frames, state, "swap");
  if (prism !== undefined) {
    const other = state.board[prism === a ? b : a]?.kind;
    const cells = state.board.flatMap((t, i) =>
      t && (other === "prism" || t.kind === other || i === prism) ? [i] : [],
    );
    clearWave(state, frames, [], [], cells);
  } else clearWave(state, frames, groups, [b, a]);
  for (let cascade = 0; state.status === "active"; cascade++) {
    const next = findMatches(state.board);
    if (!next.length) break;
    if (cascade >= 100)
      return reject("Cascade limit reached; your previous state is preserved.");
    clearWave(state, frames, next, []);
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
  if (cooldownEnabled && input.switchCooldown > 0)
    return reject(
      `Switch available after ${input.switchCooldown} more turn${input.switchCooldown === 1 ? "" : "s"}.`,
    );
  const state = clone(input);
  state.actor = actor;
  state.switchCooldown = cooldownEnabled ? SWITCH_COOLDOWN_TURNS : 0;
  return { ok: true, state, frames: [] };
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
    const { amount, blocked, matchup } = dealDamage(
      h.atk * skill.power,
      h.element,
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
