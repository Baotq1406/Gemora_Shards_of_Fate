import { createHero, type TeamBuild } from "../pets/stats.ts";
import { SPECIES_SKILLS } from "../pets/skills.ts";
import {
  isBattleSpecies,
  isLegacySpecies,
  legacySkillType,
} from "../pets/catalog.ts";
import { castEnemySkill, readyEnemySkill } from "./enemy-skill.ts";
import type { EnemyCast } from "../campaign/enemy-skills.ts";
import { enemySkillKit } from "../campaign/enemy-skills.ts";
import { executePetSkill, type SkillDamage } from "./skill-executor.ts";
import {
  afterIncomingHit,
  incomingPower,
  playerHit,
  resolveHit,
} from "../combat/hits.ts";
import {
  clearLunarFromFallenCasters,
  finishCombatPhase,
  manaFromGems,
  PET_SKILL_RULES,
  shieldRoom,
  usesPetSkills,
} from "../combat/status-effects.ts";
import {
  SIZE,
  ACTIONS,
  type ActionKind,
  type Board,
  type Tile,
  type Match,
  type MatchBonus,
} from "../board/types.ts";
import {
  adjacent,
  findMatches,
  legalMoves,
  playableSwaps,
} from "../board/rules.ts";
import type { Battle, Hero, Enemy, Frame, Effect, Outcome } from "./types.ts";
import {
  DUMMY_TIERS,
  DEFAULT_PRACTICE,
  practiceSpecies,
  SWITCH_COOLDOWN_TURNS,
  type PracticeOptions,
} from "../practice/settings.ts";

/** Battle reducers own refill RNG, cascade settlement and turn transitions.
 * Renderers consume snapshots only. AI receives the same simulation rules. */
import { searchEnemyMoves } from "../ai/index.ts";
import { equipmentSets } from "../equipment/catalog.ts";
import {
  afterMatchReward,
  afterSkill,
  eclipseBonus,
  swordSetBonus,
  verdantReduction,
} from "../equipment/effects.ts";
import { simulateMatch } from "../ai/simulation.ts";
import type {
  GemCounts,
  MatchAI,
  MatchMove,
  SearchOptions,
  SimulationRules,
} from "../ai/types.ts";
export { ENEMY_MATCH_SAMPLES, MOSSBACK_REPLY_WEIGHT } from "../ai/profiles.ts";
import { dealDamage, ELEMENTS } from "../combat/elements.ts";
export {
  elementMultiplier,
  matchupText,
  ELEMENTS,
  type Element,
} from "../combat/elements.ts";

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

function movesForTurn(
  state: Battle,
  frames: Frame[] | null,
): [number, number][] {
  const board = state.board;
  const moves = legalMoves(board);
  if (moves.length) return moves;

  // Keep the board settled throughout the shuffle. The fallback also starts
  // from a settled layout, even for very uneven inventories.
  const ordinary = board.flatMap((gem, i) =>
    gem?.special === "none" ? [i] : [],
  );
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
  snapshot(
    frames,
    state,
    "shuffle",
    [],
    [
      {
        kind: "shuffle",
        amount: 0,
        target: 0,
        text: "No moves left. Shuffling…",
      },
    ],
  );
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
  builds?: TeamBuild,
): Battle {
  const species = options.pets.map(practiceSpecies);
  if (
    !species.length ||
    species.length > 3 ||
    new Set(species).size !== species.length ||
    species.some((pet) => !isBattleSpecies(pet)) ||
    (options.targetElement !== undefined &&
      !ELEMENTS.includes(options.targetElement)) ||
    !Object.prototype.hasOwnProperty.call(DUMMY_TIERS, options.tier) ||
    ![1, 2, 3].includes(options.count) ||
    ![50, 75, 100].includes(options.hpPercent) ||
    ![0, 50, 100].includes(options.mana) ||
    (options.sparring !== undefined && typeof options.sparring !== "boolean") ||
    typeof options.switchCooldown !== "boolean"
  )
    throw new Error("Invalid practice options");
  const state = createBattle(seed);
  state.rules = PET_SKILL_RULES;
  state.heroes = species.map((pet) => {
    // Apply the equipped build before calculating the selected starting HP.
    const hero = { ...createHero(pet), ...builds?.[pet] };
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
    hp: options.sparring ? 1000 : 1,
    maxHp: options.sparring ? 1000 : 1,
    immortal: !options.sparring,
    def: tier.def,
    atk: options.sparring ? 120 : 0,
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
  frames: Frame[] | null,
  state: Battle,
  stage: Frame["stage"],
  removed: number[] = [],
  effects: Effect[] = [],
  collected?: Map<ActionKind, number>,
): void {
  if (!frames) return;
  if (state.practice) {
    const m = state.practice.metrics;
    for (const e of effects) {
      if (e.kind === "attack" || e.kind === "skill") {
        m.damage += e.amount;
        m.turnDamage += e.amount;
      }
      if (e.kind === "heal" && e.side !== "enemy") m.healing += e.amount;
      if (e.kind === "guard" && e.side !== "enemy") m.shield += e.amount;
      if (e.kind === "mana" && e.side !== "enemy") m.mana += e.amount;
      if (!usesPetSkills(state) || e.kind === "enemy")
        m.blocked += e.blocked ?? 0;
      if (e.equipmentSet) {
        const equipment = (m.equipment ??= {
          damage: 0,
          prevented: 0,
          healing: 0,
          shield: 0,
          mana: 0,
        });
        if (e.kind === "attack" || e.kind === "skill")
          equipment.damage += e.equipmentAmount ?? 0;
        if (e.kind === "enemy") equipment.prevented += e.equipmentAmount ?? 0;
        if (e.kind === "heal") equipment.healing += e.amount;
        if (e.kind === "guard") equipment.shield += e.amount;
        if (e.kind === "mana") equipment.mana += e.amount;
      }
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
function heroDamage(
  state: Battle,
  hero: Hero,
  power: number,
  target: Enemy,
  critical = state.story && random(state) * 10000 < hero.critRateBp,
  swordPower = power,
  step?: SkillDamage,
) {
  const eclipse = eclipseBonus(hero, target, state.turn);
  const damage = (value: number) =>
    critical ? (value * hero.critDamageBp) / 10000 : value;
  const equipmentSet =
    eclipse || swordPower !== power ? hero.equipmentSet : undefined;
  const v3 = usesPetSkills(state);
  const unboosted = equipmentSet
    ? (v3
        ? playerHit(state, hero, clone(target), damage(power), step)
        : dealDamage(damage(power), hero.element, { ...target })
      ).amount
    : 0;
  const strength = damage(swordPower * (1 + eclipse / 100));
  const hit = v3
    ? playerHit(state, hero, target, strength, step)
    : { ...dealDamage(strength, hero.element, target), secondary: [] };
  if (critical) hit.matchup += " · Critical!";
  if (equipmentSet)
    hit.matchup +=
      " · " + equipmentSets.find((set) => set.effect === equipmentSet)!.name;
  return {
    ...hit,
    ...(equipmentSet && {
      equipmentSet,
      equipmentAmount: hit.amount - unboosted,
    }),
  };
}
function applyEffect(
  state: Battle,
  kind: ActionKind,
  count: number,
  critical?: boolean,
  collectedMana = false,
  secondary: Effect[] = [],
): Effect {
  const hero = state.heroes[state.actor];
  let amount = 0,
    target = state.actor,
    text = "";
  if (kind === "attack") {
    target = focus(state);
    const enemy = state.enemies[target];
    // Payout groups all collected swords into one attack after cascades settle.
    // A pending charge is consumed only here, never by switching or support casts.
    const multiplier = hero.nextAttackMultiplier ?? 1;
    delete hero.nextAttackMultiplier;
    const bonus = swordSetBonus(hero, state.turn, collectedMana);
    const hit = heroDamage(
      state,
      hero,
      (hero.atk * count * multiplier) / 3,
      enemy,
      critical,
      (hero.atk * count * (multiplier + bonus / 100)) / 3,
    );
    secondary.push(...hit.secondary);
    amount = hit.amount;
    text = `${hero.name}: ${amount} damage → ${enemy.name}${hit.matchup}`;
    text += finishDamage(state);
    const { equipmentSet, equipmentAmount } = hit;
    return {
      kind,
      target,
      amount,
      text,
      ...(equipmentSet && { equipmentSet, equipmentAmount }),
    };
  } else if (kind === "heal") {
    amount = Math.min(
      hero.maxHp - hero.hp,
      Math.floor(hero.maxHp * count * 0.02),
    );
    hero.hp += amount;
    text = amount ? `${hero.name}: +${amount} HP` : `${hero.name}: HP is full`;
  } else if (kind === "guard") {
    amount = Math.min(
      usesPetSkills(state)
        ? shieldRoom(hero)
        : Math.floor(hero.maxHp * 0.3) - hero.guard,
      Math.floor(hero.maxHp * count * 0.03),
    );
    hero.guard += amount;
    text = amount
      ? `${hero.name}: +${amount} shield`
      : `${hero.name}: Shield is full`;
  } else if (kind === "mana") {
    amount = Math.min(
      100 - hero.mana,
      usesPetSkills(state) ? manaFromGems(hero, count) : count * 6,
    );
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

function applyMatchRewards(
  state: Battle,
  collected: GemCounts,
  emit?: (effects: Effect[]) => void,
  critical?: boolean,
) {
  for (const [kind, count] of collected) {
    const secondary: Effect[] = [];
    const reward = applyEffect(
      state,
      kind,
      count,
      critical,
      collected.has("mana"),
      secondary,
    );
    const extra = afterMatchReward(state, kind, count, reward);
    emit?.([reward, ...secondary, ...extra]);
  }
}
function refill(state: Battle, visibleOnly: boolean): void {
  const firstNewId = state.nextId;
  for (let col = 0; col < SIZE; col++) {
    const remaining: Tile[] = [];
    for (let row = SIZE - 1; row >= 0; row--)
      if (state.board[row * SIZE + col])
        remaining.push(state.board[row * SIZE + col]!);
    for (let row = SIZE - 1, n = 0; row >= 0; row--, n++)
      state.board[row * SIZE + col] =
        remaining[n] ?? (visibleOnly ? null : tile(state));
  }

  // Unknown incoming gems break runs during a visible-board simulation.
  if (visibleOnly) return;
  const board = state.board;
  if (findMatches(board).length || !playableSwaps(board).next().done) return;

  const incoming = board.filter(
    (gem): gem is Tile => !!gem && gem.id >= firstNewId,
  );
  const start = Math.floor(random(state) * incoming.length);
  const color = Math.floor(random(state) * ACTIONS.length);
  for (let i = 0; i < incoming.length; i++) {
    const gem = incoming[(start + i) % incoming.length];
    const original = gem.kind;
    for (let j = 0; j < ACTIONS.length; j++) {
      const candidate = ACTIONS[(color + j) % ACTIONS.length];
      if (candidate === original) continue;
      gem.kind = candidate;
      if (!findMatches(board).length && !playableSwaps(board).next().done)
        return;
    }
    gem.kind = original;
  }
}
/** Plan one clear against the settled cells for this wave. Only direct swaps
 * get shape rewards. Player and enemy swaps use this same planner. */
function planWave(
  board: Board,
  groups: Match[],
  swapped: number[],
  initial: number[] = [],
) {
  const removed = new Set(initial);
  const upgrades = new Set<number>();
  const bonuses: MatchBonus[] = [];
  for (const group of groups) {
    group.cells.forEach((c) => removed.add(c));
    if (
      group.special === "none" ||
      !swapped.some((cell) => group.cells.includes(cell))
    )
      continue;
    const kind = board[group.cells[0]]!.kind;
    if (kind === "prism") continue;
    const affected = new Set(group.cells);
    const destination = swapped.find((cell) => group.cells.includes(cell))!;
    if (group.special === "row" || group.special === "column") {
      // Prefer an ordinary gem so existing modifiers can be collected now.
      const at =
        [...swapped, ...group.cells].find(
          (cell) =>
            group.cells.includes(cell) && board[cell]?.special === "none",
        ) ?? destination;
      upgrades.add(at);
      continue;
    }
    const at = group.intersection ?? destination;
    if (group.special === "burst") {
      for (let cell = 0; cell < SIZE * SIZE; cell++)
        if (
          Math.abs((cell % SIZE) - (at % SIZE)) <= 1 &&
          Math.abs(Math.floor(cell / SIZE) - Math.floor(at / SIZE)) <= 1
        )
          affected.add(cell);
    }
    if (group.special === "prism")
      prismTargets(board, kind).forEach((cell) => affected.add(cell));
    affected.forEach((cell) => removed.add(cell));
    bonuses.push({
      special: group.special,
      at,
      kind,
      cells: [...affected],
      extra: 0,
    });
  }
  // A new double survives overlapping bursts. A same-kind Prism takes priority
  // so its board-wide sweep can collect every tile of that kind.
  for (const at of upgrades) {
    if (
      bonuses.some(
        (bonus) => bonus.special === "prism" && bonus.kind === board[at]?.kind,
      )
    )
      upgrades.delete(at);
    else removed.delete(at);
  }
  const queue = [...removed];
  for (let index = 0; index < queue.length; index++) {
    const at = queue[index];
    const current = board[at];
    if (
      !current ||
      current.special === "none" ||
      current.special === "prism" ||
      current.special === "double"
    )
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
        if (!removed.has(i) && !upgrades.has(i)) {
          removed.add(i);
          queue.push(i);
        }
      }
    }
  }
  const cells = [...removed].sort((a, b) => a - b);
  return { cells, upgrades, bonuses };
}

function countWave(
  board: Board,
  { cells, bonuses }: ReturnType<typeof planWave>,
) {
  const counts = new Map<ActionKind, number>();
  cells.forEach((i) => {
    const tile = board[i];
    if (tile && tile.kind !== "prism") {
      const reward =
        tile.special === "burst" || tile.special === "double" ? 2 : 1;
      counts.set(tile.kind, (counts.get(tile.kind) ?? 0) + reward);
    }
  });
  for (const bonus of bonuses)
    if (bonus.extra)
      counts.set(bonus.kind, (counts.get(bonus.kind) ?? 0) + bonus.extra);
  return counts;
}
function clearWave(
  state: Battle,
  frames: Frame[] | null,
  counts: Map<ActionKind, number>,
  groups: Match[],
  swapped: number[],
  initial: number[] = [],
  visibleOnly = false,
): void {
  const wave = planWave(state.board, groups, swapped, initial);
  for (const [kind, count] of countWave(state.board, wave))
    counts.set(kind, (counts.get(kind) ?? 0) + count);
  for (const at of wave.upgrades)
    state.board[at] = { ...state.board[at]!, special: "double" };
  snapshot(frames, state, "clear", wave.cells, [], counts);
  if (frames && wave.bonuses.length)
    frames[frames.length - 1].bonuses = wave.bonuses;
  wave.cells.forEach((i) => {
    state.board[i] = null;
  });
  refill(state, visibleOnly);
  snapshot(frames, state, "fall");
}
export function enemyIntent(enemy: Enemy, turn: number, rules?: number) {
  if (enemy.kit) {
    const cast = readyEnemySkill(enemy);
    return cast
      ? `Next · ${cast === "ultimate" ? "ULT" : "Skill"} · ${enemySkillKit(enemy.kit, rules)[cast].name}`
      : "";
  }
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
  finishCombatPhase(state, "player");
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
  const choice = inspectEnemyMoves(state, enemy.matchAI ?? "B", {
    moves,
    actor: incoming,
    enemy: state.enemies.indexOf(enemy),
  }).selected;
  snapshot(frames, state, "enemy-preview");
  frames[frames.length - 1].move = choice;
  const collected = collectMove(state, frames, ...choice);
  if (!collected) throw new Error("Enemy move could not resolve");
  if (incoming !== undefined) {
    state.actor = incoming;
    snapshot(frames, state, "deploy");
  }
  const special = state.turn % 3 === 0;
  prepareEnemyGuard(enemy, special);
  const hero = state.heroes[state.actor];
  const rollDodge = () => random(state) * 10000 < hero.dodgeRateBp;
  resolveEnemyPayout(
    state,
    enemy,
    hero,
    state.actor,
    special,
    collected,
    rollDodge,
    (effects, cast) => {
      if (usesPetSkills(state)) finishDamage(state);
      snapshot(frames, state, "enemy", [], effects);
      if (cast) frames[frames.length - 1].enemySkill = cast;
    },
  );
  delete state.enemyMoving;
}

/** Both AI and playback resolve the announced cast after cascades and deployment,
 * before this swap awards resources. Never recheck readiness mid-payout. */
function resolveEnemyPayout(
  state: Battle | undefined,
  enemy: Enemy,
  hero: Hero,
  actor: number,
  special: boolean,
  collected: GemCounts,
  dodged: (kind: "skill" | "attack") => boolean,
  emit: (effects: Effect[], cast?: EnemyCast) => void,
) {
  const cast = readyEnemySkill(enemy);
  if (state && cast) {
    const effects = castEnemySkill(state, enemy, cast, (power) =>
      enemyStrike(enemy, hero, actor, power, dodged("skill"), state),
    );
    emit(effects, cast);
    if (enemy.hp <= 0 || hero.hp <= 0) return;
  }
  for (const [kind, count] of collected) {
    const effects = applyEnemyEffect(
      enemy,
      hero,
      actor,
      special,
      kind,
      count,
      kind === "attack" && dodged("attack"),
      state,
    );
    emit(effects);
    if (state && usesPetSkills(state) && (enemy.hp <= 0 || hero.hp <= 0))
      return;
  }
}

function enemyStrike(
  enemy: Enemy,
  hero: Hero,
  actor: number,
  power: number,
  dodged: boolean,
  state?: Battle,
): Effect[] {
  const hit = dodged ? undefined : enemyDamage(enemy, hero, power, state);
  return [
    {
      kind: "enemy",
      target: actor,
      amount: hit?.amount ?? 0,
      ...(state && usesPetSkills(state) ? { side: "player" as const } : {}),
      text: hit
        ? enemy.name +
          ": " +
          hero.name +
          " -" +
          hit.amount +
          " HP" +
          hit.matchup
        : hero.name + " dodged!",
      ...(hit?.blocked && { blocked: hit.blocked }),
      ...(hit?.equipmentAmount !== undefined && {
        equipmentSet: "VERDANT_SENTINEL" as const,
        equipmentAmount: hit.equipmentAmount,
      }),
    },
    ...(hit?.secondary ?? []),
  ];
}

function prepareEnemyGuard(enemy: Enemy, special: boolean) {
  enemy.guard =
    special && enemy.pattern === "shield" ? Math.round(enemy.maxHp * 0.12) : 0;
}

function applyEnemyEffect(
  enemy: Enemy,
  hero: Hero,
  actor: number,
  special: boolean,
  kind: ActionKind,
  count: number,
  dodged: boolean,
  state?: Battle,
): Effect[] {
  let amount = 0;
  let text: string;
  if (kind === "attack") {
    let power = (enemy.atk * count) / 3;
    if (special && enemy.pattern === "heavy") power *= 1.6;
    if (!enemy.kit && (enemy.rage ?? 0) >= 100) {
      power *= 2;
      enemy.rage = 0;
    } else if (!enemy.kit && (enemy.mana ?? 0) >= 40) {
      power *= 1.4;
      enemy.mana! -= 40;
    }
    return enemyStrike(enemy, hero, actor, power, dodged, state);
  } else if (kind === "heal") {
    amount = Math.min(
      enemy.maxHp - enemy.hp,
      Math.floor(enemy.maxHp * count * 0.02),
    );
    enemy.hp += amount;
    text = enemy.name + ": +" + amount + " HP";
  } else if (kind === "guard") {
    amount = Math.min(
      state && usesPetSkills(state)
        ? shieldRoom(enemy)
        : Math.floor(enemy.maxHp * 0.3) - (enemy.guard ?? 0),
      Math.floor(enemy.maxHp * count * 0.03),
    );
    enemy.guard = (enemy.guard ?? 0) + amount;
    text = enemy.name + ": +" + amount + " shield";
  } else {
    const old = enemy[kind] ?? 0;
    const gain =
      kind === "mana"
        ? state && usesPetSkills(state)
          ? manaFromGems(enemy, count)
          : count * 6
        : count * 8;
    enemy[kind] = Math.min(100, old + gain);
    amount = enemy[kind]! - old;
    text = enemy.name + ": +" + amount + " " + kind;
  }
  return [
    {
      kind,
      target: state && usesPetSkills(state) ? state.enemies.indexOf(enemy) : 0,
      ...(state && usesPetSkills(state) ? { side: "enemy" as const } : {}),
      amount,
      text,
    },
  ];
}

function enemyDamage(
  enemy: Enemy,
  hero: Hero,
  power: number,
  state?: Battle,
): ReturnType<typeof dealDamage> & {
  equipmentAmount?: number;
  secondary: Effect[];
} {
  const reduction = verdantReduction(hero);
  if (state && usesPetSkills(state)) {
    const hadIce =
      hero.shields?.some((layer) => layer.source === "Frostshell") ?? false;
    const strength = incomingPower(state, enemy, hero, power);
    const original = reduction
      ? resolveHit(clone(hero), strength, enemy.element).amount
      : 0;
    const hit = resolveHit(
      hero,
      (strength * (100 - reduction)) / 100,
      enemy.element,
    );
    const secondary = afterIncomingHit(state, enemy, hero, hit.amount, hadIce);
    clearLunarFromFallenCasters(state);
    return {
      ...hit,
      secondary,
      ...(reduction
        ? {
            equipmentAmount: original - hit.amount,
            matchup: hit.matchup + " · Verdant Sentinel",
          }
        : {}),
    };
  }
  if (!reduction)
    return { ...dealDamage(power, enemy.element, hero), secondary: [] };
  const original = dealDamage(power, enemy.element, { ...hero }).amount;
  const hit = dealDamage(
    (power * (100 - reduction)) / 100,
    enemy.element,
    hero,
  );
  return {
    ...hit,
    matchup: hit.matchup + " · Verdant Sentinel",
    equipmentAmount: original - hit.amount,
    secondary: [],
  };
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
  // A forced replacement resumes the same enemy phase.
  if (start === 0) {
    for (const pet of state.heroes) delete pet.verdantUsed;
  }
  for (let index = start; index < state.enemies.length; index++) {
    const enemy = state.enemies[index];
    if (
      (state.practice && !state.practice.options.sparring) ||
      enemy.hp <= 0 ||
      enemy.atk <= 0
    )
      continue;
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
        equipmentAmount,
        secondary,
      } = enemyDamage(enemy, hero, power, state);
      effects.push({
        kind: "enemy",
        target: state.actor,
        amount,
        blocked: absorbed,
        ...(equipmentAmount !== undefined && {
          equipmentSet: "VERDANT_SENTINEL",
          equipmentAmount,
        }),
        text: `${enemy.name}: ${absorbed ? `shield blocked ${absorbed}, ` : ""}−${amount} HP ${hero.name}${matchup}`,
      });
      effects.push(...secondary);
      if (usesPetSkills(state)) finishDamage(state);
    }
    if (state.status === "won") break;
    const hero = state.heroes[state.actor];
    if (hero.hp === 0) {
      const living = state.heroes.filter((h) => h.hp > 0);
      if (!living.length || (!state.practice && state.turn >= 20)) break;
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
  finishCombatPhase(state, "enemy");
  const expired: Effect[] = [];
  state.heroes.forEach((hero, target) => {
    const temporaryGuard = hero.guard - (hero.persistentGuard ?? 0);
    if (temporaryGuard)
      expired.push({
        kind: "expire",
        target,
        amount: temporaryGuard,
        text: `${hero.name}: shield expired`,
      });
    hero.guard = hero.persistentGuard ?? 0;
    hero.usedSkill = false;
  });
  if (state.practice) {
    const m = state.practice.metrics;
    m.completedTurns++;
    m.lastTurnDamage = m.turnDamage;
    m.turnDamage = 0;
  }
  if (
    state.status !== "won" &&
    (state.heroes.every((h) => h.hp <= 0) ||
      (!state.practice && state.turn >= 20))
  )
    state.status = "lost";
  if (state.status === "active") {
    if (!opener) state.turn++;
    for (const pet of state.heroes) {
      if (pet.sunforgeUntil !== undefined && state.turn > pet.sunforgeUntil)
        delete pet.sunforgeUntil;
    }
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
function collectMove(
  state: Battle,
  frames: Frame[] | null,
  a: number,
  b: number,
  visibleOnly = false,
) {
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
    clearWave(state, frames, collected, [], [], [...cells, prism], visibleOnly);
  } else clearWave(state, frames, collected, groups, [b, a], [], visibleOnly);
  for (let cascade = 0; ; cascade++) {
    const next = findMatches(state.board);
    if (!next.length) break;
    if (cascade >= 100) return null;
    clearWave(state, frames, collected, next, [], [], visibleOnly);
  }
  return collected;
}

/** Shared domain adapter. Search reuses real board/combat rules without owning a turn. */
const simulationRules: SimulationRules = {
  collectMove,
  movesForTurn,
  legalMoves,
  prepareEnemyGuard,
  resolveEnemyPayout,
  applyMatchRewards,
};

/** Teaching preview. Pass an explicit seed to fill the board, or null to leave
 * unknown incoming cells empty. Search uses the same resolver without frames. */
export function previewMatchMove(
  input: Battle,
  move: MatchMove,
  seed: number | null = null,
) {
  if (!adjacent(...move) || !input.board[move[0]] || !input.board[move[1]])
    return null;
  const frames: Frame[] = [];
  const result = simulateMatch(simulationRules, input, move, seed, frames);
  return (
    result && {
      board: result.state.board,
      collected: [...result.collected],
      frames,
    }
  );
}

/** Public diagnostics API also used by battle execution and the teaching demo. */
export function inspectEnemyMoves(
  input: Battle,
  policy: MatchAI,
  options: SearchOptions = {},
) {
  return searchEnemyMoves(simulationRules, input, policy, options);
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
  if (
    !input.heroes[input.actor] ||
    input.heroes[input.actor].hp <= 0 ||
    (usesPetSkills(input) && input.pendingEnemyIndex !== undefined)
  )
    return reject("Choose a living pet.");
  const state = clone(input),
    frames: Frame[] = [];
  const collected = collectMove(state, frames, a, b);
  if (!collected) return reject("No match · your turn is preserved.");
  applyMatchRewards(state, collected, (effects) =>
    snapshot(frames, state, "action", [], effects),
  );
  finishCombatPhase(state, "player");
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
    finishCombatPhase(state, "player");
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

/** Refills the practice gauge without resolving a move or recording a gem reward. */
export function fillPracticeRage(input: Battle): Battle {
  if (
    !input.practice ||
    input.status !== "active" ||
    input.pendingEnemyIndex !== undefined ||
    input.rage === 100
  )
    return input;
  return { ...input, rage: 100 };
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
  if (
    input.status !== "active" ||
    !hero ||
    hero.hp <= 0 ||
    (!usesPetSkills(input) && !isLegacySpecies(hero.species)) ||
    (usesPetSkills(input) && input.pendingEnemyIndex !== undefined)
  )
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
  if (state.practice) state.practice.metrics.casts++;
  if (usesPetSkills(state)) {
    focus(state);
    const effects = executePetSkill(state, ultimate, (enemy, power, step) =>
      heroDamage(state, h, power, enemy, undefined, power, step),
    );
    finishDamage(state);
    effects.push(...afterSkill(state, ultimate, effects));
    snapshot(frames, state, "skill", [], effects);
    if (ultimate) frames[0].ultimate = true;
    return { ok: true, state, frames };
  }
  if (!isLegacySpecies(h.species))
    return reject("This pet cannot use a skill.");
  const skill = SPECIES_SKILLS[h.species][ultimate ? "ultimate" : "normal"];
  const skillType = legacySkillType(h.species);
  const effects: Effect[] = [];
  if ("nextAttackMultiplier" in skill) {
    // guard includes both layers. Replace only this skill's persistent portion,
    // preserving temporary shields from sigils/allies and never stacking casts.
    const amount = skill.guard - (h.persistentGuard ?? 0);
    h.guard += amount;
    h.persistentGuard = skill.guard;
    h.nextAttackMultiplier = skill.nextAttackMultiplier;
    effects.push({
      kind: "guard",
      target: actor,
      amount,
      text: `${skill.name}: ${h.name} gains ${amount} shield; next basic attack +${Math.round((skill.nextAttackMultiplier - 1) * 100)}% (no stacking)`,
    });
  } else if (skillType === "damage") {
    const target = focus(state),
      e = state.enemies[target];
    const { amount, blocked, matchup, equipmentSet, equipmentAmount } =
      heroDamage(state, h, h.atk * skill.power, e);
    effects.push({
      kind: "skill",
      target,
      amount,
      blocked,
      ...(equipmentSet && { equipmentSet, equipmentAmount }),
      text: `${skill.name}: ${amount} damage → ${e.name}${matchup}${finishDamage(state)}`,
    });
  } else
    state.heroes.forEach((ally, target) => {
      if (ally.hp <= 0) return;
      const heal = skillType === "heal";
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
  effects.push(...afterSkill(state, ultimate, effects));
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
  const place = (i: number, action: ActionKind) => {
    state.board[i] = tile(state, action);
  };
  if (kind === "prism") {
    for (const cell of [22, 23, 25, 26, 31]) place(cell, "mana");
    place(24, "heal");
    return { state, move: [31, 24] };
  }
  if (kind === "burst") {
    for (const cell of [16, 22, 24, 30, 37]) place(cell, "attack");
    place(23, "heal");
    place(25, "heal");
    return { state, move: [16, 23] };
  }
  if (kind === "column") {
    for (const cell of [8, 15, 23, 29]) place(cell, "attack");
    place(22, "heal");
    return { state, move: [23, 22] };
  }
  const action = ACTIONS.includes(kind as ActionKind)
    ? (kind as ActionKind)
    : "attack";
  place(22, action);
  place(23, action);
  place(24, action === "heal" ? "mana" : "heal");
  place(31, action);
  // Ordinary drills isolate a three-match. The four-match drill extends it.
  for (const cell of [21, 25]) place(cell, action === "heal" ? "mana" : "heal");
  if (kind === "row") place(25, action);
  if (kind === "rage") state.rage = 80;
  return { state, move: [31, 24] };
}
