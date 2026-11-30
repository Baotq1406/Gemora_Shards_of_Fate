import assert from "node:assert/strict";
import { test } from "node:test";
import { adjacent, createPractice, createLesson, findMatches, legalMoves, SIZE } from "../src/index.ts";

// Full cluster detection is the independent oracle for the endpoint-only query.
function referenceMoves(board) {
  const moves = [];
  for (let a = 0; a < SIZE * SIZE; a++) {
    for (const b of [a + 1, a + SIZE]) {
      if (!adjacent(a, b) || !board[a] || !board[b]) continue;
      const swapped = board.slice();
      [swapped[a], swapped[b]] = [swapped[b], swapped[a]];
      if (board[a].kind === "prism" || board[b].kind === "prism" ||
          findMatches(swapped).some(match => match.cells.includes(a) || match.cells.includes(b)))
        moves.push([a, b]);
    }
  }
  return moves;
}

test("endpoint move query preserves ordering, Prism, gaps, existing matches and board data", () => {
  const boards = Array.from({ length: 200 }, (_, i) => createPractice(i + 1).board);
  const varied = boards.map((board, i) => board.map((tile, j) =>
    j === i % 49 ? null :
    j === (i + 7) % 49 ? { ...tile, kind: "prism", special: "prism" } :
    j < 5 ? { ...tile, kind: "heal" } : tile));
  const drills = ["row", "column", "burst", "prism"].map(kind => createLesson(kind).state.board);
  for (const board of [...boards, ...varied, ...drills]) {
    const before = structuredClone(board);
    assert.deepEqual(legalMoves(board), referenceMoves(board));
    assert.deepEqual(board, before);
  }
});
