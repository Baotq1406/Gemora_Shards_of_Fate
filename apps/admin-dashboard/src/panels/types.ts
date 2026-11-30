import type { Battle, Pet, Player, Stage } from "../data";

export type PanelState =
  | { kind: "player"; item: Player }
  | { kind: "pet"; item: Pet }
  | { kind: "stage"; item: Stage }
  | { kind: "battle"; item: Battle };
