import test from "node:test";
import assert from "node:assert/strict";
import { findMatches, legalMoves, combatStats } from "../src/index.ts";
import {
  OPENING, createOpeningBattle, createStoryBattle, applyOpeningMove, winsOpening,
} from "../src/opening.ts";

test("session seeds create settled playable boards and preserve legacy encounters", () => {
  const boards = new Set();
  for (let seed = 0; seed < 100; seed++) {
    const state = createOpeningBattle(1, ["gem"], undefined, seed);
    assert.equal(findMatches(state.board).length, 0);
    assert.ok(legalMoves(state.board).length);
    assert.deepEqual(state, createOpeningBattle(1, ["gem"], undefined, seed));
    boards.add(JSON.stringify(state.board));
  }
  assert.equal(boards.size, 100);
  assert.deepEqual(
    createOpeningBattle(1, ["gem"]),
    createOpeningBattle(1, ["gem"], undefined, OPENING[0].seed),
  );
});

test("issued seed replays victory and an enemy opening turn", () => {
  const builds = { gem: { ...combatStats("gem"), atk: 100000 } };
  const seed = 4294967295;
  const initial = createOpeningBattle(1, ["gem"], builds, seed);
  const pair = legalMoves(initial.board).find(([a, b]) =>
    applyOpeningMove(initial, ["swap", a, b]).state.status === "won");
  assert.ok(pair);
  const move = ["swap", ...pair];
  assert.equal(applyOpeningMove(initial, move).state.status, "won");
  assert.equal(winsOpening(1, ["gem"], [move], builds, seed), true);
  const encounter = { ...OPENING[0], speed: 10000 };
  let openingTurn;
  const state = createStoryBattle(encounter, ["gem"], undefined,
    turn => { openingTurn = turn; }, seed);
  assert.ok(openingTurn);
  assert.deepEqual(state, createStoryBattle(encounter, ["gem"], undefined, undefined, seed));
});
