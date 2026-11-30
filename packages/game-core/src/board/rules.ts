// Pure board queries. These functions never mutate a battle or consume its RNG.
import { SIZE, type Board, type Match } from "./types.ts";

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
      // A T/L blast is centered on the actual junction. Connected shapes with
      // multiple junctions use the first horizontal run's first junction.
      intersection: group
        .filter((run) => run.axis === "row")
        .flatMap((run) => run.cells)
        .find((cell) =>
          group.some(
            (run) => run.axis === "column" && run.cells.includes(cell),
          ),
        ),
    }))
    .sort((a, b) => a.cells[0] - b.cells[0]);
}
/** Query a virtual swap without allocating a board. A new match must cross an
 * endpoint. Coordinates keep adjacent rows from wrapping around the grid. */
function completesLine(board: Board, at: number, other: number, kind: string): boolean {
  const column = at % SIZE;
  const row = Math.floor(at / SIZE);
  const matches = (dx: number, dy: number): boolean => {
    const x = column + dx;
    const y = row + dy;
    if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return false;
    const index = y * SIZE + x;
    return board[index === other ? at : index]?.kind === kind;
  };
  return (
    (matches(-1, 0) && (matches(-2, 0) || matches(1, 0))) ||
    (matches(1, 0) && matches(2, 0)) ||
    (matches(0, -1) && (matches(0, -2) || matches(0, 1))) ||
    (matches(0, 1) && matches(0, 2))
  );
}

export function* playableSwaps(board: Board): Generator<[number, number]> {
  for (let a = 0; a < SIZE * SIZE; a++)
    for (const b of [a + 1, a + SIZE]) {
      if (!adjacent(a, b) || !board[a] || !board[b]) continue;
      if (board[a]!.kind === "prism" || board[b]!.kind === "prism") {
        yield [a, b];
        continue;
      }
      if (
        completesLine(board, a, b, board[b]!.kind) ||
        completesLine(board, b, a, board[a]!.kind)
      )
        yield [a, b];
    }
}

export function legalMoves(board: Board): [number, number][] {
  return [...playableSwaps(board)];
}

