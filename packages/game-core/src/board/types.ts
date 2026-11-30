export const SIZE = 7;
export const ACTIONS = ["attack", "heal", "guard", "mana", "rage"] as const;
export type ActionKind = (typeof ACTIONS)[number];
type MatchShape = "row" | "column" | "burst" | "prism";
export type Special = "none" | MatchShape | "double";
/** The double modifier keeps its original kind and moves with its tile ID.
 * Row, column, burst and prism tiles also remain readable in older snapshots. */
export type Tile = { id: number; kind: ActionKind | "prism"; special: Special };
export type Board = (Tile | null)[];
export type Match = {
  cells: number[];
  special: "none" | MatchShape;
  intersection?: number;
};
export type MatchBonus = {
  special: MatchShape;
  at: number;
  kind: ActionKind;
  cells: number[];
  extra: number;
};
