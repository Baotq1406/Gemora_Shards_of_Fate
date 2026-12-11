import {
  enemyIntent,
  type Battle,
  type Board,
  type Effect,
  type Frame,
  type Species,
} from "@gemora/game-core";
import type { Sfx } from "../../app/sfx";
import { spentShields } from "./skill-vfx";

export function boardClearSfx(
  frame: Frame,
  before: Board,
  cascade: number,
): Sfx {
  if (
    frame.bonuses?.some((bonus) => bonus.special === "prism") ||
    frame.removed.some((index) => before[index]?.special === "prism")
  )
    return "board/prism";
  if (
    frame.bonuses?.some((bonus) => bonus.special === "burst") ||
    frame.removed.some((index) => before[index]?.special === "burst")
  )
    return "board/burst";
  if (
    frame.state.board.some(
      (tile, index) =>
        tile?.special === "double" && before[index]?.special !== "double",
    )
  )
    return "board/double";
  if (cascade === 0) return "board/match";
  return cascade === 1 ? "board/cascade" : "board/chain";
}

// In the existing frame contract, critical hits and dodges are conveyed by
// combat log text. Shield loss and resource changes are already in the snapshots.
function impactSfx(
  effect: Effect,
  before: Battle,
  after: Battle,
): Sfx | undefined {
  if (
    effect.kind === "attack" ||
    effect.kind === "skill" ||
    effect.kind === "enemy"
  ) {
    if (effect.text.includes(" dodged!")) return "battle/dodge";
    if (effect.blocked) {
      const foe = effect.kind !== "enemy" && effect.side !== "player";
      const old = (foe ? before.enemies : before.heroes)[effect.target];
      const next = (foe ? after.enemies : after.heroes)[effect.target];
      if (old && next && (old.guard ?? 0) > 0 && !(next.guard ?? 0))
        return "battle/break";
      if (
        old &&
        next &&
        "species" in old &&
        "species" in next &&
        spentShields(old, next).some((layer) => layer.broken)
      )
        return "battle/break";
      return "battle/block";
    }
    if (effect.text.includes("Critical!")) return "battle/critical";
    if (effect.amount) return "battle/hit";
  }
  if (!effect.amount) return;
  if (effect.kind === "guard") return "battle/guard";
  if (effect.kind === "heal") return "battle/heal";
  if (effect.kind === "mana") return "battle/mana";
  if (effect.kind === "rage" && before.rage < 100 && after.rage >= 100)
    return "battle/rage";
}

const impactPriority: readonly Sfx[] = [
  "battle/break",
  "battle/dodge",
  "battle/block",
  "battle/critical",
  "battle/hit",
  "battle/guard",
  "battle/heal",
  "battle/rage",
  "battle/mana",
];

export function combatSfx(frame: Frame, before: Battle) {
  const cues = frame.effects.map((effect) =>
    impactSfx(effect, before, frame.state),
  );
  return impactPriority.find((cue) => cues.includes(cue));
}

const spellSounds: Record<Species, readonly [Sfx, Sfx]> = {
  gem: ["skills/light", "skills/light"],
  emberhorn: ["skills/fire", "skills/fire"],
  coralfin: ["skills/water", "skills/water"],
  leafwing: ["skills/leaf", "skills/leaf"],
  glimwing: ["skills/light", "skills/light"],
  ashclaw: ["skills/fire", "skills/fire"],
  frostshell: ["skills/frost", "skills/frost"],
  thornpaw: ["skills/leaf", "skills/leaf"],
  duskfox: ["skills/dark", "skills/dark"],
  auralis: ["skills/light", "skills/light"],
  noctyra: ["skills/dark", "skills/dark"],
};

export function skillSfx(frame: Frame) {
  return spellSounds[frame.state.heroes[frame.state.actor].species][
    frame.ultimate ? 1 : 0
  ];
}

export function enemyWarning(before: Battle, after: Battle) {
  const warning = (enemy: Battle["enemies"][number], state: Battle) => {
    if (enemy.hp <= 0) return "";
    const intent = enemyIntent(enemy, state.turn, state.rules);
    return enemy.kit || intent.endsWith("this turn") ? intent : "";
  };
  return after.enemies.some((enemy, index) => {
    const intent = warning(enemy, after);
    return (
      intent &&
      (!before.enemies[index] ||
        warning(before.enemies[index], before) !== intent)
    );
  });
}
