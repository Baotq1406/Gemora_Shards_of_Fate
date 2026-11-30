import test from "node:test";
import assert from "node:assert/strict";
import {
  ACTIONS, createBattle, createLesson, createPractice, expireTurn, findMatches,
  ENEMY_MATCH_SAMPLES, inspectEnemyMoves, legalMoves, previewMatchMove, swapTiles,
} from "../src/index.ts";
import { applyOpeningMove, createOpeningBattle, winsOpening } from "../src/campaign/opening.ts";

const firstClear = (outcome) => outcome.frames.find((frame) => frame.stage === "clear");

function fixture(cells, from, to, kind = "attack") {
  const state = createPractice(1);
  state.board = Array.from({ length: 49 }, (_, i) => ({
    id: i + 1,
    kind: ACTIONS[(i % 7 + Math.floor(i / 7) * 2) % 5],
    special: "none",
  }));
  state.nextId = 50;
  for (const cell of cells) state.board[cell].kind = kind;
  state.board[to].kind = kind === "heal" ? "guard" : "heal";
  state.board[from].kind = kind;
  assert.equal(findMatches(state.board).length, 0, "fixture must start settled");
  return { state, move: [from, to] };
}

test("four in a line pays three sigils and saves one double for a later match", () => {
  for (const [kind, cells, nextMove] of [
    ["row", [22, 23, 25], [23, 30]],
    ["column", [8, 15, 29], [28, 35]],
  ]) {
    const { state, move } = createLesson(kind);
    const saved = structuredClone(state);
    const result = swapTiles(state, ...move);
    const clear = firstClear(result);
    assert.deepEqual(clear.removed, cells);
    assert.deepEqual(clear.collected, [["attack", 3]]);
    const id = state.board[move[0]].id;
    assert.deepEqual(clear.state.board[move[1]], { id, kind: "attack", special: "double" });
    assert.deepEqual(result.state.board.find((tile) => tile.id === id), clear.state.board[move[1]]);
    assert.deepEqual(state, saved);
    const next = swapTiles(result.state, ...nextMove);
    const consumption = firstClear(next);
    assert.ok(consumption.removed.some((cell) => consumption.state.board[cell].id === id));
    assert.deepEqual(consumption.collected, [["attack", 4]]);
    assert.ok(next.state.board.every((tile) => tile.id !== id));
  }
});

test("four-matches at the board edges upgrade the destination in either orientation", () => {
  for (const [cells, from, to] of [
    [[0, 1, 2, 3], 8, 1],
    [[3, 4, 5, 6], 11, 4],
    [[0, 7, 14, 21], 8, 7],
    [[21, 28, 35, 42], 36, 35],
  ]) {
    const { state, move } = fixture(cells, from, to);
    const clear = firstClear(swapTiles(state, ...move));
    assert.deepEqual(clear.removed, cells.filter((cell) => cell !== to));
    assert.equal(clear.state.board[to].special, "double");
  }
});

test("T and L blasts use the junction, include long arms, and count overlapping cells once", () => {
  for (const [cells, from, to, junction] of [
    [[22, 23, 24, 30, 37], 16, 23, 23],
    [[42, 43, 44, 37, 30], 45, 44, 44],
    [[0, 1, 2, 9, 16], 3, 2, 2],
  ]) {
    const setup = fixture(cells, from, to);
    // Keep the first shape a five-tile T instead of extending into the base pattern.
    if (junction === 23) setup.state.board[25].kind = "heal";
    const clear = firstClear(swapTiles(setup.state, ...setup.move));
    assert.equal(clear.bonuses[0].special, "burst");
    assert.equal(clear.bonuses[0].at, junction);
    const expected = new Set(cells);
    for (let i = 0; i < 49; i++)
      if (Math.abs(i % 7 - junction % 7) <= 1 && Math.abs(Math.floor(i / 7) - Math.floor(junction / 7)) <= 1)
        expected.add(i);
    assert.deepEqual(clear.removed, [...expected].sort((a, b) => a - b));
    assert.equal(clear.collected.reduce((total, [, count]) => total + count, 0), expected.size);
  }
});

test("Prism collects the matched function across the board, including a double", () => {
  for (const kind of ACTIONS) {
    const { state, move } = createLesson("prism");
    for (const cell of [22, 23, 25, 26, 31]) state.board[cell].kind = kind;
    state.board[24].kind = kind === "heal" ? "guard" : "heal";
    // Isolate the five-match from existing endpoint sigils for every function.
    for (const cell of [21, 27]) state.board[cell].kind = kind === "heal" ? "guard" : "heal";
    const remote = state.board.findIndex((tile, i) => i < 21 && tile.kind === kind);
    state.board[remote].special = "double";
    const result = swapTiles(state, ...move);
    const clear = firstClear(result);
    const expected = clear.state.board.flatMap((tile, i) => tile.kind === kind ? [i] : []);
    assert.ok(expected.length > 5);
    assert.deepEqual(clear.removed, expected);
    assert.deepEqual(clear.collected, [[kind, expected.length + 1]]);
    assert.equal(clear.bonuses[0].extra, 0);
    assert.ok(result.state.board.every((tile) => tile.special !== "prism"));
  }

});

test("a cascade four-match pays each tile with no new shape bonus or stored special", () => {
  // Fixed seed produces a four-match during the fall, after an ordinary three-match.
  let found = false;
  for (let seed = 1; seed < 60 && !found; seed++) {
    const state = createPractice(seed);
    for (const move of legalMoves(state.board)) {
      const result = swapTiles(state, ...move);
      const clears = result.frames.filter((frame) => frame.stage === "clear");
      const cascade = clears.slice(1).find((frame) => findMatches(frame.state.board).some((match) => match.special !== "none"));
      if (!cascade) continue;
      assert.ok(clears.slice(1).every((frame) => !frame.bonuses));
      const previous = clears[clears.indexOf(cascade) - 1];
      const before = previous.collected.reduce((total, [, count]) => total + count, 0);
      const after = cascade.collected.reduce((total, [, count]) => total + count, 0);
      assert.equal(after - before, cascade.removed.length);
      assert.ok(result.state.board.every((tile) => tile.special === "none"));
      found = true;
      break;
    }
  }
  assert.ok(found, "must exercise a cascade with a four/five/T/L match");
});

test("all Map 1 encounters resolve the selected swap with shared player rules", () => {
  for (let stage = 1; stage <= 10; stage++) {
    const state = createOpeningBattle(stage, ["gem"]);
    assert.equal(state.enemies[0].matchAI, stage <= 4 ? "B" : "C");
    // Restore a common board after any opening attack from a faster enemy.
    const lesson = createLesson(stage % 2 ? "row" : "prism").state;
    Object.assign(state, { board: lesson.board, nextId: lesson.nextId, seed: lesson.seed });
    const before = structuredClone(state);
    const decision = inspectEnemyMoves(state, state.enemies[0].matchAI);
    const expected = previewMatchMove(state, decision.selected, state.seed);
    const actual = expireTurn(state);
    assert.deepEqual(state, before);
    const clears = actual.frames.filter((frame) => frame.stage === "clear");
    assert.deepEqual(clears.map((frame) => frame.collected),
      expected.frames.filter((frame) => frame.stage === "clear").map((frame) => frame.collected));
    assert.deepEqual(actual.state.board, expected.board);
    assert.deepEqual(actual, expireTurn(state));
    assert.deepEqual(inspectEnemyMoves({ ...state, seed: 12345 }, state.enemies[0].matchAI), decision);
  }
});

test("Sprout Drake selects from visible rewards and resolves its PvE move with the shared rules", () => {
  const opening = createOpeningBattle(1, ["gem"]);
  const result = swapTiles(opening, 15, 16);
  const start = result.frames.find((frame) => frame.stage === "enemy-preview");
  const visible = inspectEnemyMoves(start.state, "B");
  assert.deepEqual(start.move, visible.selected);
  const burst = visible.rows.find(({move}) => move[0] === 20 && move[1] === 27);
  assert.equal(burst.effects.find(({kind}) => kind === "heal").amount, 0);
  const double = previewMatchMove(start.state, [8, 9]);
  assert.deepEqual(double.collected, [["rage", 3]]);
  assert.ok(double.board.some((tile) => tile?.kind === "rage" && tile.special === "double"));
  const expected = previewMatchMove(start.state, start.move, start.state.seed);
  const actual = result.frames.filter((frame) => frame.stage === "clear" && frame.state.enemyMoving);
  assert.deepEqual(actual.map((frame) => frame.collected), expected.frames
    .filter((frame) => frame.stage === "clear").map((frame) => frame.collected));
  assert.deepEqual(result.state.board, expected.board);
  assert.deepEqual(result, swapTiles(opening, 15, 16));
});

test("a heart-only move has zero value at full HP and can win at critical HP", () => {
  const state = createOpeningBattle(1, ["gem"]);
  const board = createBattle(5);
  Object.assign(state, { board: board.board, nextId: board.nextId });
  const hearts = [47, 48];
  const heartScore = ({rows}) => rows.find(({move}) =>
    move[0] === hearts[0] && move[1] === hearts[1],
  );
  const full = inspectEnemyMoves(state, "B");
  assert.deepEqual(full.selected, [35, 36]);
  assert.equal(heartScore(full).visible, 0);
  state.enemies[0].hp -= 1;
  const almostFull = heartScore(inspectEnemyMoves(state, "B"));
  assert.equal(almostFull.effects[0].amount, 1);
  assert.equal(almostFull.visible, 0.7);
  state.enemies[0].hp = 32;
  const critical = inspectEnemyMoves(state, "B");
  assert.deepEqual(critical.selected, hearts);
  assert.equal(heartScore(critical).effects[0].amount, 38);
});

test("other PvE enemies also rank by actual healing and ignore capped heart rewards", () => {
  const state = createOpeningBattle(2, ["gem"]);
  const board = createBattle(5);
  Object.assign(state, { board: board.board, nextId: board.nextId, seed: board.seed });
  assert.equal(state.enemies[0].matchAI, "B");
  const decision = inspectEnemyMoves(state, "B");
  const hearts = decision.rows.find(({move}) => move[0] === 47 && move[1] === 48);
  assert.equal(hearts.visible, 0);
  const turn = expireTurn(state);
  const swap = turn.frames.find(({stage, state}) => stage === "swap" && state.enemyMoving);
  assert.equal(swap.state.board[decision.selected[0]].id, state.board[decision.selected[1]].id);
  assert.ok(turn.frames.some(({effects}) => effects.some(({kind, amount}) => kind === "enemy" && amount > 0)));
});

test("all clear/fall waves finish before payouts and a single turn handoff", () => {
  const { state, move } = createLesson("burst");
  const result = swapTiles(state, ...move);
  const firstAction = result.frames.findIndex((frame) => frame.stage === "action");
  const lastFall = result.frames.findLastIndex((frame) => frame.stage === "fall");
  assert.ok(firstAction > lastFall);
  assert.ok(result.frames.slice(0, firstAction).every((frame) => frame.state.heroes[0].hp === state.heroes[0].hp));
  assert.equal(result.state.turn, state.turn + 1);
  assert.deepEqual(result, swapTiles(state, ...move));
});

test("Mossback can trade immediate rewards to reduce the risk of a sword Prism", () => {
  const state = createOpeningBattle(5, ["gem"]);
  const board = createBattle(547);
  Object.assign(state, { board: board.board, nextId: board.nextId });
  Object.assign(state.enemies[0], { hp: 460, mana: 30, guard: 0, rage: 0 });
  Object.assign(state.heroes[0], { hp: 750, mana: 28, critRateBp: 0, dodgeRateBp: 0 });
  const before = structuredClone(state);
  const aggressive = inspectEnemyMoves(state, "C", { replyWeight: 0.2 });
  const defensive = inspectEnemyMoves(state, "C", { replyWeight: 0.8 });
  assert.deepEqual(aggressive.selected, [44, 45]);
  assert.deepEqual(defensive.selected, [39, 46]);
  const row = aggressive.rows.find(({move}) => move === aggressive.selected);
  const boardAfter = previewMatchMove(state, row.move, ENEMY_MATCH_SAMPLES[2]).board;
  const reply = previewMatchMove({ ...state, board: boardAfter }, row.samples[2].reply.move);
  assert.ok(reply.frames.some((frame) =>
    frame.bonuses?.some(({special,kind}) => special === "prism" && kind === "attack"),
  ));
  const chosen = inspectEnemyMoves(state, "C");
  assert.deepEqual(inspectEnemyMoves({ ...state, seed: 12345 }, "C"), chosen);
  assert.deepEqual(state, before);
  const outcome = expireTurn(state);
  assert.deepEqual(outcome.frames.find((frame) => frame.stage === "enemy-preview").move, chosen.selected);
  assert.deepEqual(outcome, expireTurn(state));
});

test("Map 1 victory proofs replay the same B/C enemy turn on every stage", () => {
  const builds = {
    gem: { atk: 5000, maxHp: 100000, speed: 1000,
      critRateBp: 0, critDamageBp: 15000, dodgeRateBp: 0 },
  };
  for (let stage = 1; stage <= 10; stage++) {
    const state = createOpeningBattle(stage, ["gem"], builds);
    const timeout = applyOpeningMove(state, ["timeout"]);
    assert.ok(timeout.ok);
    assert.ok(timeout.frames.some((frame) => frame.stage === "enemy-preview"));
    const moves = [["timeout"]];
    let current = timeout.state;
    while (current.status === "active") {
      const available = legalMoves(current.board);
      const attack = available.find((move) =>
        previewMatchMove(current, move).collected.some(([kind]) => kind === "attack"));
      const move = current.heroes[0].mana >= 40
        ? ["skill"] : ["swap", ...(attack ?? available[0])];
      moves.push(move);
      const result = applyOpeningMove(current, move);
      assert.ok(result.ok);
      current = result.state;
    }
    assert.equal(current.status, "won");
    assert.equal(winsOpening(stage, ["gem"], moves, builds), true);
  }
});
