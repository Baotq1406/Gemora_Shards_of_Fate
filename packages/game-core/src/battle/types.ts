import type { PetBuild, Species } from "../pets/stats.ts";
import type { EquipmentEffect } from "../equipment/catalog.ts";
import type { Element } from "../combat/elements.ts";
import type { ActionKind, Board, MatchBonus } from "../board/types.ts";
import type { PracticeOptions, PracticeMetrics } from "../practice/settings.ts";
import type { CombatEffects, Battlefield } from "../combat/status-effects.ts";
import type { EnemyCast, EnemyKitId } from "../campaign/enemy-skills.ts";

export type Hero = PetBuild &
  CombatEffects & {
    name: string;
    species: Species;
    element: Element;
    hp: number;
    maxHp: number;
    atk: number;
    guard: number;
    /** Persistent portion of total guard; 0 <= persistentGuard <= guard.
     * Temporary shields absorb damage first. This portion survives turn end/switch. */
    persistentGuard?: number;
    /** One pending basic-attack multiplier, owned by this pet until consumed. */
    nextAttackMultiplier?: number;
    mana: number;
    usedSkill: boolean;
    honeybloomTurn?: number;
    eclipseTurn?: number;
    wardenReadyTurn?: number;
    sunforgeUntil?: number;
    /** Shared by all enemy hits in this phase, even through a forced switch. */
    verdantUsed?: true;
  };
export type Enemy = CombatEffects & {
  /** Present only on encounters that replace the legacy sword multipliers. */
  kit?: EnemyKitId;
  /** Search policy only. All PvE enemies resolve the same match rules as players. */
  matchAI?: "B" | "C";
  speed?: number;
  mana?: number;
  rage?: number;
  pattern?: "heavy" | "shield";
  element: Element;
  guard?: number;
  name: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  immortal?: boolean;
  executeImmune?: boolean;
};
export type Battle = {
  /** Unversioned snapshots retain legacy combat. API tickets pin their rules. */
  rules?: number;
  phase?: number;
  field?: Battlefield;
  story?: boolean;
  enemyMoving?: boolean;
  board: Board;
  heroes: Hero[];
  enemies: Enemy[];
  actor: number;
  target: number;
  rage: number;
  switchCooldown: number;
  /** Next enemy to resolve after the player chooses a replacement. */
  pendingEnemyIndex?: number;
  turn: number;
  seed: number;
  nextId: number;
  status: "active" | "won" | "lost";
  practice?: { options: PracticeOptions; metrics: PracticeMetrics };
};
export type Effect = {
  kind: ActionKind | "enemy" | "expire" | "skill" | "shuffle" | "status";
  amount: number;
  target: number;
  text: string;
  side?: "player" | "enemy";
  /** Presentation hint from an already resolved secondary effect. */
  visual?: "seed" | "reflect" | "execute" | "chill";
  blocked?: number;
  equipmentSet?: EquipmentEffect;
  /** Actual HP damage added or prevented by the set after shields and overkill. */
  equipmentAmount?: number;
};
export type Frame = {
  stage:
    | "deploy"
    | "enemy-preview"
    | "swap"
    | "shuffle"
    | "clear"
    | "fall"
    | "action"
    | "enemy"
    | "ready"
    | "skill";
  collected?: [ActionKind, number][];
  bonuses?: MatchBonus[];
  move?: [number, number];
  state: Battle;
  removed: number[];
  effects: Effect[];
  ultimate?: boolean;
  enemySkill?: EnemyCast;
};
export type Outcome = {
  ok: boolean;
  state: Battle;
  frames: Frame[];
  reason?: string;
};
