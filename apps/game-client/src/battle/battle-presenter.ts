import type { Battle, Board, Frame } from "@gemora/game-core";
import type { OpeningMove } from "@gemora/game-core/opening";
import type { BoardRenderer } from "./rendering/board-renderer";
import type { createBattleMotion } from "./effects/battle-motion";
import { info, image, rewardNames } from "./ui/gem-labels";
import { playSfx, type Sfx } from "../app/sfx";
import {
  boardClearSfx,
  combatSfx,
  enemyWarning,
  skillSfx,
} from "./effects/battle-sfx";

interface PresentationContext {
  state: Battle;
  readonly motion: boolean;
  readonly renderer: BoardRenderer;
  signal: AbortSignal;
  root: HTMLElement;
  cells: HTMLButtonElement[];
  rewardTray: HTMLElement;
  tally: HTMLElement;
  battleMotion: ReturnType<typeof createBattleMotion>;
  renderHud: () => void;
  draw: () => void;
  say: (message: string) => void;
  pause: (ms: number) => Promise<void>;
  animateTravel: (
    previous: Board,
    falling: boolean,
    raised?: number,
    returning?: boolean,
  ) => Promise<void> | undefined;
  breakGems: (
    frame: Frame,
    previous: Board,
    cascade: number,
    ticket: AbortSignal,
  ) => Promise<void>;
}

/** One presentation run per computed outcome. The controller owns the input lock
 * and calls commit even when animation is skipped. State and renderer are read
 * live so Motion Off and WebGL fallback can take effect between awaited frames. */
export function createBattlePresenter(
  context: PresentationContext,
  move?: OpeningMove,
) {
  const {
    root,
    cells,
    rewardTray,
    tally,
    battleMotion,
    renderHud,
    draw,
    say,
    pause,
    animateTravel,
    breakGems,
  } = context;
  let prismMana = false;
  let cascade = 0;
  let collected: NonNullable<Frame["collected"]> = [];
  let actionIndex = 0;
  let lifetime: AbortSignal | undefined;
  let instantFeedback = false;
  return async (frame: Frame, ticket: AbortSignal): Promise<void> => {
    if (ticket.aborted) return;
    const signal = (lifetime ??= AbortSignal.any([context.signal, ticket]));
    function sound(cue: Sfx, gain = 1) {
      if (signal.aborted || (!context.motion && instantFeedback)) return;
      instantFeedback = true;
      playSfx(cue, { signal, gain });
    }
    function combat(before: Battle) {
      const cue = combatSfx(frame, before);
      if (cue) sound(cue);
      if (enemyWarning(before, frame.state)) sound("battle/warning", 0.7);
    }
    if (frame.stage === "swap") {
      if (context.motion) sound("board/swap", 0.7);
      prismMana = false;
      if (move?.[0] === "swap" && !frame.state.enemyMoving) {
        const first = frame.state.board[move[1]]?.kind;
        const second = frame.state.board[move[2]]?.kind;
        prismMana =
          (first === "prism" && second === "mana") ||
          (first === "mana" && second === "prism");
      }
      cascade = 0;
      actionIndex = 0;
      collected = [];
    }
    if (frame.stage === "action") {
      const effect = frame.effects[0];
      const label = rewardNames[collected[actionIndex][0]];
      rewardTray.innerHTML = `<div class="b-reward-list">${collected
        .map(
          ([kind, count], index) =>
            `<span class="b-reward-chip ${index === actionIndex ? "current" : index < actionIndex ? "done" : ""}" aria-label="${info[kind].name} ×${count}">${image(kind)}×${count}</span>`,
        )
        .join("")}</div><b>${label}</b>`;
      rewardTray.hidden = false;
      tally.replaceChildren();
      const apply = () => {
        if (context.state === frame.state || ticket.aborted) return;
        combat(context.state);
        context.state = frame.state;
        renderHud();
        if (!effect.amount && effect.kind !== "attack")
          rewardTray.querySelector("b")!.textContent = `${label} · Full`;
        say(frame.effects.map((entry) => entry.text).join(" · "));
      };
      if (
        prismMana &&
        effect.kind === "mana" &&
        effect.amount &&
        context.motion &&
        context.renderer.manaFlight
      ) {
        const source = rewardTray.querySelector<HTMLElement>(".current")!;
        const target = root.querySelector<HTMLElement>(".b-pet-motion")!;
        await context.renderer.manaFlight(source, target);
        if (ticket.aborted) return;
      }
      await Promise.all([
        battleMotion.show(frame, apply).then(apply),
        pause(380),
      ]);
      actionIndex++;
      return;
    }
    if (!rewardTray.hidden) {
      if (context.motion)
        await rewardTray
          .animate([{ opacity: 1 }, { opacity: 0 }], 170)
          .finished.catch(() => {});
      rewardTray.hidden = true;
      rewardTray.replaceChildren();
      if (ticket.aborted) return;
    }
    if (frame.stage === "deploy") {
      say("Deploying " + frame.state.heroes[frame.state.actor].name + ".");
      await battleMotion.switchPet(() => {
        if (ticket.aborted) return;
        if (context.state !== frame.state) sound("battle/switch");
        context.state = frame.state;
        renderHud();
      });
      return;
    }
    const before = context.state;
    if (frame.stage === "skill") {
      // Publish the playback lock during windup. The combat snapshot lands with the hit.
      draw();
      const apply = () => {
        if (context.state === frame.state || ticket.aborted) return;
        sound(skillSfx(frame));
        const impact = combatSfx(frame, before);
        if (impact === "battle/break" || impact === "battle/block")
          sound(impact, 0.75);
        context.state = frame.state;
        draw();
        say(frame.effects.map((effect) => effect.text).join(" · "));
      };
      await Promise.all([
        battleMotion
          .show(frame, apply, before, () => sound("skills/charge", 0.7))
          .then(apply),
        pause(550),
      ]);
      return;
    }
    if (frame.stage === "shuffle") {
      say(frame.effects[0].text);
      await pause(650);
      if (ticket.aborted) return;
    }
    const previous = context.state.board;
    context.state = frame.state;
    draw();
    if (frame.stage === "enemy-preview" && frame.move) {
      say("Enemy Turn");
      const highlighted = frame.move.map((index) => cells[index]);
      highlighted.forEach((cell) => cell.classList.add("b-enemy-preview"));
      try {
        await pause(350);
      } finally {
        highlighted.forEach((cell) => cell.classList.remove("b-enemy-preview"));
      }
      return;
    }
    if (frame.stage === "clear") {
      sound(boardClearSfx(frame, previous, cascade));
      prismMana ||=
        frame.bonuses?.some(
          (bonus) => bonus.special === "prism" && bonus.kind === "mana",
        ) ?? false;
      await breakGems(frame, previous, cascade++, ticket);
      if (ticket.aborted) return;
      collected = frame.collected!;
      tally.innerHTML = collected
        .map(
          ([kind, count]) =>
            `<span aria-label="${info[kind].name} ×${count}">${image(kind)}×${count}</span>`,
        )
        .join("");
    }
    if (frame.stage === "enemy" || frame.stage === "ready") combat(before);
    const effects = battleMotion.show(frame, undefined, before);
    if (frame.effects.length) {
      const lines = frame.effects.map((e) => e.text);
      say(lines.join(" · "));
    }
    if (frame.stage === "clear") {
      if (context.motion) await pause(105);
    } else if (frame.stage === "fall") {
      await animateTravel(previous, true);
      if (context.motion) sound("board/land", 0.42);
    } else if (frame.stage === "shuffle") {
      await animateTravel(previous, false);
    } else if (frame.stage === "swap") {
      await animateTravel(
        previous,
        false,
        !context.state.enemyMoving && move?.[0] === "swap"
          ? move[2]
          : undefined,
      );
    } else {
      await Promise.all([
        effects,
        frame.stage === "enemy" && frame.effects.length
          ? pause(550)
          : undefined,
      ]);
    }
  };
}
