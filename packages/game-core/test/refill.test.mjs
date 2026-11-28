import test from "node:test";
import assert from "node:assert/strict";
import { ACTIONS, createBattle, createPractice, expireTurn, findMatches, legalMoves, swapTiles } from "../src/index.ts";

function deadBoard(state) {
  state.board = Array.from({ length: 49 }, (_, i) => ({
    id: i + 1,
    kind: ACTIONS[(i % 7 + Math.floor(i / 7) * 2) % 5],
    special: i === 48 ? "row" : "none",
  }));
  state.nextId = 50;
  state.seed = 2;
  return state;
}

test("the final refill rescues the board without losing an existing charge or interrupting a cascade", () => {
  const state = deadBoard(createPractice());
  state.board[1].kind = state.board[8].kind;
  state.board[2].kind = state.board[8].kind = "attack";
  const result = swapTiles(state, 1, 8);
  assert.equal(result.ok, true);
  assert.deepEqual(result, swapTiles(state, 1, 8));
  assert.equal(result.frames.filter(f => f.stage === "fall").length, 2);
  assert.ok(!result.frames.some(f => f.effects.some(e => e.kind === "shuffle")));
  assert.deepEqual(result.state.board[48], state.board[48]);
  assert.equal(findMatches(result.state.board).length, 0);
  assert.ok(legalMoves(result.state.board).length);
});

test("turn handoff shuffles existing tiles on deadlock and leaves playable layouts alone", () => {
  const state = deadBoard(createBattle());
  assert.equal(legalMoves(state.board).length, 0);
  const result = expireTurn(state);
  assert.ok(result.frames.some(f => f.stage === "shuffle"));
  assert.deepEqual(result.state.board.toSorted((a,b) => a.id-b.id), state.board);
  assert.deepEqual(result.state.board[48], state.board[48]);
  assert.equal(findMatches(result.state.board).length, 0);
  assert.ok(legalMoves(result.state.board).length);

  state.board[0].kind = state.board[0].special = "prism";
  assert.deepEqual(expireTurn(state).state.board, state.board);
  state.board[0].special = "none";
  state.board[0].kind = "attack";
  state.board[1].kind = "guard";
  assert.equal(legalMoves(state.board).length, 1);
  assert.deepEqual(expireTurn(state).state.board, state.board);
});
