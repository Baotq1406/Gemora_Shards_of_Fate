import type { Battle, Pet, Stage } from "../data";

export type PanelState =
  | { kind: "pet"; item: Pet }
  | { kind: "stage"; item: Stage }
  | { kind: "battle"; item: Battle };
