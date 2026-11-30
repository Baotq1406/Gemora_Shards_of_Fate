import type { Board, Tile } from "@gemora/game-core";
import { SIZE } from "@gemora/game-core";

export const tileArt = (kind: Tile["kind"]) =>
  `/art/board/tile-${kind}-v1.webp`;
export const modifiers = {
  row: "charge-h",
  column: "charge-v",
  burst: "burst",
  double: "double",
} as const;

/** Presentation only. The turn controller owns input, tile identities, timing and rewards. */
export interface BoardRenderer {
  sync(board: Board): void;
  travel(
    current: Board,
    previous: Board,
    falling: boolean,
    raised?: number,
    returning?: boolean,
  ): Promise<void>;
  pulse(index: number, clearing: boolean, duration: number): Promise<void>;
  burst(current: Board, removed: number[]): void;
  manaFlight?(source: HTMLElement, target: HTMLElement): Promise<void>;
  stop(): void;
  destroy(): void;
}

/** Animated board moves follow the same tile IDs, refill origins and travel timing. */
export function gemMoves(
  current: Board,
  previous: Board,
  falling: boolean,
  returning: boolean,
) {
  const origins = new Map(previous.map((tile, i) => [tile?.id, i]));
  const incoming = Array<number>(SIZE).fill(0);
  if (falling)
    current.forEach((tile, i) => {
      if (tile && !origins.has(tile.id)) incoming[i % SIZE]++;
    });
  return current.flatMap((tile, index) => {
    if (!tile) return [];
    const origin = origins.get(tile.id);
    if (origin === index) return [];
    const x = index % SIZE,
      y = Math.floor(index / SIZE);
    const dx = origin === undefined ? 0 : (origin % SIZE) - x;
    const dy =
      origin === undefined ? -incoming[x] : Math.floor(origin / SIZE) - y;
    const duration = falling
      ? Math.min(380, 160 + Math.sqrt(Math.max(1, -dy)) * 80)
      : returning
        ? 150
        : 200;
    return [{ id: tile.id, index, x, y, dx, dy, duration }];
  });
}

/** Instant, input-accessible board used during GPU startup and after context loss. */
export function createDomBoard(cells: HTMLButtonElement[]): BoardRenderer {
  const gems = cells.map((cell) => cell.firstElementChild as HTMLElement);
  const keys: string[] = [];
  return {
    sync(current) {
      current.forEach((tile, i) => {
        gems[i].hidden = !tile;
        if (!tile) return;
        const { kind, special } = tile;
        const key = kind + special;
        if (keys[i] === key) return;
        keys[i] = key;
        const face = new Image(160, 160);
        face.src = tileArt(kind);
        face.alt = "";
        face.draggable = false;
        gems[i].replaceChildren(face);
        if (special !== "none" && special !== "prism") {
          const mark = new Image();
          mark.src = `/art/board/${modifiers[special]}.svg`;
          mark.alt = "";
          mark.className = "b-modifier";
          gems[i].append(mark);
        }
      });
    },
    burst(_board, removed) {
      for (const i of removed) gems[i].hidden = true;
    },
    // All DOM frames are synchronous and share the controller's turn ordering.
    travel: async () => {},
    pulse: async () => {},
    stop() {},
    destroy() {},
  };
}
