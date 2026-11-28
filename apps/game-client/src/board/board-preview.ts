import {
  SIZE,
  TURN_LIMIT_SECONDS,
  expireTurn,
  adjacent,
  createLesson,
  createPractice,
  DEFAULT_PRACTICE,
  type PracticeOptions,
  type Species,
  type TeamBuild,
  type Element as BattleElement,
  legalMoves,
  prismTargets,
  swapTiles,
  useSkill,
  useUltimate,
  switchHero,
  setPracticeSwitchCooldown,
  type Frame,
  type Outcome,
  type Tile,
} from "@gemora/game-core";
import "./board-preview.css";
import { realms } from "../campaign/realms";
import { demoMap } from "../campaign/woods-demo";
import { PETS } from "./pet-art";
import {
  OPENING,
  createStoryBattle,
  type StoryEncounter,
  type OpeningMove,
} from "@gemora/game-core/opening";
import { players } from "../api/players";
import { errorMessage } from "../api/http";
import { renderPracticeHud, settingsMarkup } from "./practice-ui";
import { createTurnClock } from "./turn-clock";
import { bindPetWheel } from "./pet-wheel";
import { createBattleMotion } from "./battle-motion";
import { BattleController } from "./battle-controller";
import {
  createDomBoard,
  tileArt as art,
  type BoardRenderer,
} from "./board-renderer";

const info = {
  attack: {
    name: "Dragon Sword",
    desc: "Match 3 to deal 100% of the active pet's ATK to the selected target.",
  },
  heal: {
    name: "Vital Heart",
    desc: "Match 3 to restore 6% max HP to the active pet.",
  },
  guard: {
    name: "Dragon Shield",
    desc: "Match 3 to grant a shield equal to 9% max HP. Expires after the turn.",
  },
  mana: {
    name: "Storm Crystal",
    desc: "Match 3 to restore 18 mana. Regular skills cost 40 mana.",
  },
  rage: {
    name: "Dragon Rage",
    desc: "Match 3 to gain 24 team Rage. At 100, activate the current pet's Ultimate.",
  },
  prism: {
    name: "Fate Prism",
    desc: "Match 5 in a line to create. Choose a neighboring sigil to preview its targets.",
  },
};
const specialName = {
  none: "",
  row: "Row Charge",
  column: "Column Charge",
  burst: "Burst 3×3",
  prism: "Prism",
};
const image = (kind: keyof typeof info, cls = "") =>
  `<img class="${cls}" src="${art(kind)}" width="160" height="160" alt="" draggable="false">`;
const rewardNames = {
  attack: "Attack",
  heal: "Healing",
  guard: "Shield",
  mana: "Mana",
  rage: "Rage",
};

export function startBoardPreview(opening?: {
  stage: number;
  team: Species[];
  builds?: TeamBuild;
  battleId?: string;
  demo?: StoryEncounter;
}): void {
  const encounter = opening?.demo ?? (opening && OPENING[opening.stage - 1]);
  const realm = realms.find((r) => r.id === encounter?.realm);
  const mapUrl = opening?.demo
    ? demoMap
    : realm
      ? `/campaign?realm=${realm.id}`
      : location.search.includes("preview=") ||
          document.referrer === location.origin + "/?preview=home"
        ? "/?preview=home"
        : "/home";
  const view = new URLSearchParams(location.hash.slice(1));
  const mapPosition = new URLSearchParams({
    stage: String(encounter?.stage ?? 1),
  });
  if (view.has("scroll") && view.has("width")) {
    mapPosition.set(
      "scroll",
      String(Math.max(0, Number(view.get("scroll")) || 0)),
    );
    mapPosition.set("width", String(Number(view.get("width")) || 0));
  }
  const returnUrl = encounter ? mapUrl + "#" + mapPosition : mapUrl;
  let moves: OpeningMove[] = [];
  let drill: "burst" | "prism" | null = null;
  let hint: number[] = [];
  let firstTurn: Outcome | undefined;
  const makeBattle = (seed: number) => {
    if (opening && encounter) {
      firstTurn = undefined;
      return createStoryBattle(
        encounter,
        opening.team,
        opening.builds,
        (turn) => {
          firstTurn = turn;
        },
      );
    }
    const battle = createPractice(seed, options);
    hint = [];
    if (drill) {
      const { state: lesson, move } = createLesson(drill);
      hint = move;
      Object.assign(battle, {
        board: lesson.board,
        nextId: lesson.nextId,
        seed: lesson.seed,
      });
    }
    return battle;
  };
  const root = document.querySelector<HTMLDivElement>("#app")!;
  const params = new URLSearchParams(location.search);
  const initialSeed = Number(params.get("seed")) || 17011;
  let options: PracticeOptions = structuredClone(DEFAULT_PRACTICE);
  let state = makeBattle(initialSeed),
    selected: number | null = null;
  let prismTarget: number | null = null;
  let seed = initialSeed;
  let drag: { index: number; pointerId: number; x: number; y: number } | null =
      null,
    suppressClick = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let motion = !reduced.matches;
  const controller = new AbortController();
  const signal = controller.signal;
  const turns = new BattleController(signal);
  const pause = (ms: number) => turns.pause(motion ? ms : 0);
  document.documentElement.lang = "en";
  document.body.classList.add("board-page");
  document.body.classList.toggle("b-forest-battle", Boolean(opening));
  if (realm)
    document.body.style.setProperty(
      "--encounter-background",
      `url("/art/campaign/${realm.id}.webp")`,
    );
  document.title = (encounter?.title ?? "Training") + " · Gemora";
  root.innerHTML = `<main class="b-shell">
    <header class="b-header"><a class="b-home" href="${returnUrl}" aria-label="${realm ? `Back to ${realm.name}` : "Back to island"}">‹</a><div class="b-heading"><h1>${encounter?.title ?? "Training Grounds"}</h1></div><div class="b-header-actions">${opening ? "" : '<button class="b-button" data-settings>⚙ <span>Team & targets</span></button>'}<button class="b-button b-reset" data-reset aria-label="Reset session">↻ <span>Reset</span></button></div></header>
    <section class="b-battle-hud" aria-label="Battle stats"><details id="b-player-hud" class="b-stat-card"><summary></summary><div class="b-stat-details"></div></details><div class="b-turn-medal"><span>TURN</span><strong id="b-turn">1</strong><div class="b-turn-clock" role="timer" aria-label="${opening ? "Turn time remaining" : "Unlimited practice time"}"><img src="/art/board/icons/turn-clock.svg" width="26" height="26" alt=""><b></b></div><small>${opening?.demo ? "DEMO" : opening ? "STORY" : "PRACTICE"}</small></div><details id="b-target-hud" class="b-stat-card"><summary></summary><div class="b-stat-details"></div></details></section>
    <section class="b-stage" aria-label="${realm ? `${realm.name} encounter` : "Training arena"}"><div class="b-pet-side"><div id="b-pet-stage" class="b-fighter-side b-pet-stage"></div><nav id="b-pet-switch" aria-label="Switch active pet"></nav></div><section class="b-arena" aria-label="${opening ? "Encounter board" : "Training board"}"><div class="b-board-head"><span id="b-phase">Your turn</span></div><div class="b-frame"><div id="b-board" class="b-board" role="group" aria-label="Board with 7 rows and 7 columns"></div></div><div id="b-rage" class="b-rage-panel"></div></section><div id="b-dummy-stage" class="b-fighter-side b-dummy-stage"></div></section>
    <div class="b-command-line"><button class="b-button b-hint" data-hint>✦ Hint</button><p id="b-message" role="status" aria-live="polite">${encounter?.hint ?? "Match 3 sigils, use skills, or switch your active pet."}</p><button class="b-motion" data-motion aria-label="Motion effects" aria-pressed="${motion}">${motion ? "Motion: On" : "Motion: Off"}</button></div>
    <div id="b-result" class="b-result" role="status"></div><div class="b-action-dock"><section id="b-skills" aria-label="Active pet skills"></section></div><dialog id="b-settings" aria-labelledby="b-settings-title"></dialog>
  </main>`;
  const nav = root.querySelector<HTMLElement>("#b-pet-switch")!;
  const compact = matchMedia(
    "(max-width: 759px), (orientation: landscape) and (max-width: 1000px) and (max-height: 540px)",
  );
  const placeSwitch = () => {
    if (compact.matches) root.querySelector(".b-action-dock")!.prepend(nav);
    else root.querySelector(".b-pet-side")!.append(nav);
  };
  placeSwitch();
  compact.addEventListener("change", placeSwitch, { signal });
  bindPetWheel(nav, signal);
  const clock = createTurnClock(
    root.querySelector<HTMLElement>(".b-turn-clock")!,
    TURN_LIMIT_SECONDS[opening ? "pve" : "practice"],
    () => {
      drag = null;
      void play(expireTurn(state), ["timeout"]);
    },
    signal,
  );
  const board = root.querySelector<HTMLElement>("#b-board")!;
  const prismCaption = document.createElement("span");
  prismCaption.className = "b-prism-caption";
  prismCaption.setAttribute("role", "status");
  root.querySelector(".b-board-head")!.prepend(prismCaption);
  const tally = document.createElement("span");
  tally.className = "b-gem-tally";
  root.querySelector(".b-board-head")!.prepend(tally);
  const rewardTray = document.createElement("div");
  rewardTray.className = "b-reward-tray";
  rewardTray.hidden = true;
  board.innerHTML = Array.from(
    { length: SIZE * SIZE },
    (_, i) =>
      `<button type="button" class="b-tile" data-cell="${i}"><span class="b-gem"></span></button>`,
  ).join("");
  const cells = [...board.querySelectorAll<HTMLButtonElement>("[data-cell]")];
  let renderer: BoardRenderer = createDomBoard(cells);
  let pendingRenderer: BoardRenderer | undefined;
  board.dataset.renderer = "dom";
  board.append(rewardTray);
  signal.addEventListener("abort", () => {
    pendingRenderer?.destroy();
    renderer.destroy();
  });
  const dialog = root.querySelector<HTMLDialogElement>("#b-settings")!;
  const battleMotion = createBattleMotion(root, () => motion, signal);
  root.addEventListener(
    "submit",
    (event) => {
      if (
        !(event.target instanceof HTMLFormElement) ||
        event.target.id !== "b-config"
      )
        return;
      event.preventDefault();
      if (turns.busy) return;
      const data = new FormData(event.target),
        pets = data.getAll("pet") as PracticeOptions["pets"];
      if (!pets.length || pets.length > 3) {
        root.querySelector("#b-form-error")!.textContent = pets.length
          ? "Choose up to three pets."
          : "Choose at least one pet.";
        return;
      }
      options = {
        pets,
        targetElement: data.get("targetElement") as BattleElement,
        tier: data.get("tier") as PracticeOptions["tier"],
        count: Number(data.get("count")) as PracticeOptions["count"],
        hpPercent: Number(data.get("hp")) as PracticeOptions["hpPercent"],
        mana: Number(data.get("mana")) as PracticeOptions["mana"],
        switchCooldown: options.switchCooldown,
      };
      dialog.close();
      const setup = data.get("drill");
      drill = setup === "burst" || setup === "prism" ? setup : null;
      clock.reset();
      state = makeBattle(++seed);
      selected = null;
      draw();
      say(
        drill
          ? "Try the two highlighted sigils."
          : "Select a pet and match tiles to test your team.",
      );
      root
        .querySelector<HTMLButtonElement>("[data-settings]")
        ?.focus({ preventScroll: true });
    },
    { signal },
  );
  root.addEventListener(
    "change",
    (event) => {
      const input = event.target;
      if (
        !(input instanceof HTMLInputElement) ||
        !input.matches("[data-switch-rule], [data-settings-cooldown]")
      )
        return;
      if (turns.busy) {
        renderHud();
        return;
      }
      state = setPracticeSwitchCooldown(state, input.checked);
      options = structuredClone(state.practice!.options);
      renderHud();
      if (!dialog.open)
        root
          .querySelector<HTMLInputElement>("[data-switch-rule]")
          ?.focus({ preventScroll: true });
      say(
        options.switchCooldown
          ? "Switch cooldown enabled: wait 3 matching turns after each switch."
          : "Free switching enabled for practice.",
      );
    },
    { signal },
  );
  function say(message: string): void {
    root.querySelector<HTMLElement>("#b-message")!.textContent = message;
  }
  function updateGem(index: number, tile: Tile) {
    const cell = cells[index];
    const { id, kind, special } = tile;
    cell.dataset.tile = String(id);
    if (cell.dataset.kind === kind && cell.dataset.special === special) return;
    cell.dataset.kind = kind;
    cell.dataset.special = special;
    const { name, desc } = info[kind];
    const row = Math.floor(index / SIZE) + 1;
    const col = (index % SIZE) + 1;
    const suffix = special === "none" ? "" : `, ${specialName[special]}`;
    cell.setAttribute(
      "aria-label",
      `Row ${row}, column ${col}: ${name}${suffix}`,
    );
    cell.title =
      special === "burst"
        ? `${name}: Clear a 3×3 area and collect +1 extra ${name}.`
        : `${name}: ${desc}`;
  }

  function renderBoard(): void {
    // Swap at a turn boundary so an in-flight cascade always finishes on one renderer.
    if (pendingRenderer && !turns.busy) {
      renderer.destroy();
      renderer = pendingRenderer;
      pendingRenderer = undefined;
      board.dataset.renderer = "pixi";
      cells.forEach((cell) => cell.firstElementChild?.replaceChildren());
    }
    renderer.sync(state.board);
    board.setAttribute("aria-busy", String(turns.busy));
    if (
      selected === null ||
      state.board[selected]?.kind !== "prism" ||
      turns.busy
    )
      prismTarget = null;
    const kind =
      prismTarget === null ? undefined : state.board[prismTarget]?.kind;
    const targets = new Set(kind ? prismTargets(state.board, kind) : []);
    const caption = kind
      ? `${kind === "prism" ? "All tiles" : rewardNames[kind]} ×${targets.size} · Select target again to swap`
      : !turns.busy &&
          selected !== null &&
          state.board[selected]?.kind === "prism"
        ? "Choose a neighbor to preview"
        : "";
    if (prismCaption.textContent !== caption)
      prismCaption.textContent = caption;
    cells.forEach((cell, index) => {
      const tile = state.board[index];
      if (tile) updateGem(index, tile);
      cell.disabled =
        !tile ||
        turns.busy ||
        state.status !== "active" ||
        state.pendingEnemyIndex !== undefined;
      cell.classList.toggle("b-selected", index === selected);
      cell.classList.toggle("b-hinted", hint.includes(index));
      cell.classList.toggle("b-prism-hit", targets.has(index));
      cell.classList.toggle("b-prism-target", index === prismTarget);
      cell.setAttribute("aria-pressed", String(index === selected));
    });
  }

  function animateTravel(
    previous: typeof state.board,
    falling: boolean,
    raised?: number,
    returning = false,
  ) {
    if (motion)
      return renderer.travel(state.board, previous, falling, raised, returning);
  }
  async function breakGems(
    frame: Frame,
    previous: typeof state.board,
    cascade: number,
    ticket: AbortSignal,
  ) {
    for (const index of frame.removed) {
      const tile = frame.state.board[index];
      if (tile?.special !== "burst") continue;
      const badge = document.createElement("span");
      badge.className = "b-burst-bonus";
      badge.innerHTML = image(tile.kind) + "+1";
      badge.setAttribute("aria-label", `Bonus ${info[tile.kind].name} +1`);
      cells[index].append(badge);
      // Keep the bonus legible through the fall, including with reduced motion.
      window.setTimeout(() => badge.remove(), 650);
    }
    if (!motion) return;
    const removed = new Set(frame.removed);
    state.board.forEach((tile, index) => {
      if (
        tile &&
        !removed.has(index) &&
        tile.special !== previous[index]?.special
      )
        void renderer.pulse(index, false, 120);
    });
    await Promise.all(
      frame.removed.map((index) =>
        renderer.pulse(index, true, cascade ? 75 : 90),
      ),
    );
    if (!motion || ticket.aborted) return;
    renderer.burst(state.board, frame.removed);
  }
  function renderHud(): void {
    renderPracticeHud(
      root,
      state,
      turns.busy,
      options,
      encounter
        ? `/art/enemies/${encounter.realm}/${encounter.sprite}.webp`
        : undefined,
    );
    battleMotion.sync();
    clock.sync(
      state.turn,
      !turns.busy &&
        state.status === "active" &&
        state.pendingEnemyIndex === undefined,
    );
  }
  function draw(): void {
    renderHud();
    renderBoard();
  }
  async function play(outcome: Outcome, move?: OpeningMove): Promise<void> {
    const focusedCell =
      document.activeElement instanceof HTMLElement
        ? document.activeElement.dataset.cell
        : undefined;
    selected = null;
    hint = [];
    if (!outcome.ok) {
      say(outcome.reason!);
      if (
        motion &&
        move?.[0] === "swap" &&
        adjacent(move[1], move[2]) &&
        state.status === "active" &&
        state.heroes[state.actor]?.hp > 0
      ) {
        const [, a, b] = move;
        const original = state;
        const swapped = [...state.board];
        [swapped[a], swapped[b]] = [swapped[b], swapped[a]];
        const ticket = turns.begin("playback");
        state = { ...state, board: swapped };
        draw();
        await animateTravel(original.board, false, b);
        state = original;
        if (signal.aborted) return;
        renderBoard();
        if (!ticket.aborted) await animateTravel(swapped, false, a, true);
        if (signal.aborted) return;
        turns.finish(ticket);
        draw();
        if (focusedCell !== undefined)
          cells[Number(focusedCell)]?.focus({ preventScroll: true });
      }
      renderBoard();
      return;
    }
    if (opening && move) moves.push(move);
    let prismMana = false;
    let cascade = 0;
    let collected: NonNullable<Frame["collected"]> = [];
    let actionIndex = 0;
    // Announce the same earned rewards even if the player skips their animations.
    const summary = outcome.frames.flatMap((frame) =>
      frame.stage === "action"
        ? [frame.effects[0].text]
        : state.practice && frame.stage === "ready"
          ? frame.effects
              .filter((effect) => effect.kind === "expire")
              .map((effect) => effect.text)
          : [],
    );
    await turns.play(
      outcome.frames,
      async (frame, ticket) => {
        if (frame.stage === "swap") {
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
            if (state === frame.state || ticket.aborted) return;
            state = frame.state;
            renderHud();
            if (!effect.amount && effect.kind !== "attack")
              rewardTray.querySelector("b")!.textContent = `${label} · Full`;
            say(effect.text);
          };
          if (
            prismMana &&
            effect.kind === "mana" &&
            effect.amount &&
            motion &&
            renderer.manaFlight
          ) {
            const source = rewardTray.querySelector<HTMLElement>(".current")!;
            const target = root.querySelector<HTMLElement>(".b-pet-motion")!;
            await renderer.manaFlight(source, target);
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
          if (motion)
            await rewardTray
              .animate([{ opacity: 1 }, { opacity: 0 }], 170)
              .finished.catch(() => {});
          rewardTray.hidden = true;
          rewardTray.replaceChildren();
          if (ticket.aborted) return;
        }
        if (frame.stage === "deploy") {
          say("Deploying " + frame.state.heroes[frame.state.actor].name + ".");
          await battleMotion.switchPet(
            PETS[frame.state.heroes[frame.state.actor].species].art,
            () => {
              if (ticket.aborted) return;
              state = frame.state;
              renderHud();
            },
          );
          return;
        }
        if (frame.stage === "shuffle") {
          say(frame.effects[0].text);
          await pause(650);
          if (ticket.aborted) return;
        }
        const previous = state.board;
        state = frame.state;
        draw();
        if (frame.stage === "clear") {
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
        const effects = battleMotion.show(frame);
        if (frame.effects.length) {
          const lines = frame.effects.map((e) => e.text);
          say(lines.join(" · "));
        }
        if (frame.stage === "clear") {
          if (motion) await pause(105);
        } else if (frame.stage === "fall") {
          await animateTravel(previous, true);
        } else if (frame.stage === "shuffle") {
          await animateTravel(previous, false);
        } else if (frame.stage === "swap") {
          await animateTravel(
            previous,
            false,
            !state.enemyMoving && move?.[0] === "swap" ? move[2] : undefined,
          );
        } else {
          await Promise.all([
            effects,
            (frame.stage === "enemy" && frame.effects.length) ||
            frame.stage === "skill"
              ? pause(550)
              : undefined,
          ]);
        }
      },
      () => {
        state = outcome.state;
      },
    );
    if (signal.aborted) return;
    rewardTray.hidden = true;
    rewardTray.replaceChildren();
    tally.replaceChildren();
    draw();
    if (focusedCell !== undefined)
      board
        .querySelector<HTMLButtonElement>(`[data-cell="${focusedCell}"]`)
        ?.focus({ preventScroll: true });
    if (state.pendingEnemyIndex !== undefined) {
      root
        .querySelector<HTMLButtonElement>('[data-reserve="0"]')
        ?.focus({ preventScroll: true });
      say("Your pet fainted. Choose a pet to continue.");
    } else if (state.status === "active")
      say(
        summary.length
          ? summary.join(" · ")
          : move?.[0] === "timeout"
            ? "Time expired. The enemy acted."
            : "Your turn · match tiles, use skills or switch pets.",
      );
    else if (opening && state.status === "won") {
      await saveVictory();
    } else
      say(
        state.status === "won"
          ? "Victory! Training does not grant account rewards."
          : "Battle ended. Reset to try again.",
      );
  }
  async function saveVictory() {
    if (!opening || turns.busy) return;
    const result = root.querySelector<HTMLElement>("#b-result")!;
    if (opening.demo) {
      say("Demo victory!");
      result.innerHTML = `<a class="b-button" href="${returnUrl}">Choose another encounter</a>`;
      return;
    }
    const ticket = turns.begin("saving");
    renderHud();
    result.replaceChildren();
    say("Victory! Saving your progress…");
    try {
      const roster = await players.completeOpening(
        opening.stage,
        moves,
        opening.battleId,
      );
      const victoryUrl =
        roster.openingCleared === opening.stage &&
        opening.stage < OPENING.length
          ? mapUrl + "#stage=" + (opening.stage + 1) + "&unlock=1"
          : returnUrl;
      root.querySelector<HTMLAnchorElement>(".b-home")!.href = victoryUrl;
      say(
        opening.stage === 1
          ? "Victory! Leafwing joined your collection."
          : opening.stage === OPENING.length
            ? "Victory! Whispering Woods cleared!"
            : "Victory! Encounter cleared.",
      );
      result.innerHTML = `<a class="b-button" href="${victoryUrl}">Return to ${realm?.name}</a>`;
    } catch (error) {
      say(errorMessage(error));
      result.innerHTML =
        '<button class="b-button" data-retry-save>Retry saving victory</button>';
    } finally {
      turns.finish(ticket);
      renderHud();
    }
  }
  function aimPrism(from: number, to: number): boolean {
    if (!adjacent(from, to)) return false;
    const prism = state.board[from]?.kind === "prism" ? from : to;
    if (state.board[prism]?.kind !== "prism") return false;
    const target = prism === from ? to : from;
    if (selected !== prism || prismTarget !== target) {
      selected = prism;
      prismTarget = target;
      hint = [];
      renderBoard();
    }
    return true;
  }
  function choose(index: number): void {
    if (
      turns.busy ||
      state.status !== "active" ||
      state.pendingEnemyIndex !== undefined
    )
      return;
    if (selected === null) {
      selected = index;
      hint = [];
      renderBoard();
      return;
    }
    if (selected === index) selected = null;
    else if (adjacent(selected, index)) {
      if (index !== prismTarget && aimPrism(selected, index)) return;
      void play(swapTiles(state, selected, index), ["swap", selected, index]);
      return;
    } else {
      selected = index;
      prismTarget = null;
    }
    renderBoard();
  }
  root.addEventListener(
    "click",
    (event) => {
      const button = (event.target as Element).closest<HTMLButtonElement>(
        "button",
      );
      if (!button) return;
      if (button.dataset.close !== undefined) {
        dialog.close();
        return;
      }
      if (button.dataset.motion !== undefined) {
        setMotion(!reduced.matches && !motion);
        return;
      }
      if (turns.busy || clock.expireIfDue()) return;
      if (button.dataset.retrySave !== undefined) {
        void saveVictory();
        return;
      }
      if (button.dataset.settings !== undefined) {
        dialog.innerHTML = settingsMarkup(options);
        dialog.querySelector<HTMLSelectElement>('[name="drill"]')!.value =
          drill ?? "";
        dialog.showModal();
        return;
      }
      if (button.dataset.cell !== undefined) {
        if (suppressClick) return;
        choose(Number(button.dataset.cell));
      }
      if (button.dataset.actor !== undefined) {
        const next = Number(button.dataset.actor);
        if (next === state.actor) return;
        const switched = switchHero(state, next);
        if (!switched.ok) {
          say(switched.reason!);
          return;
        }
        if (state.story && state.pendingEnemyIndex === undefined) {
          say("Switch committed. Enemy turn.");
          void play(switched, ["switch", next]);
          return;
        }
        const replacement = switched.frames.length > 0;
        if (opening && !replacement) moves.push(["switch", next]);
        const ticket = turns.begin("switching");
        draw();
        say("Deploying " + state.heroes[next].name + "…");
        void battleMotion
          .switchPet(PETS[state.heroes[next].species].art, () => {
            state = switched.frames[0]?.state ?? switched.state;
            renderHud();
          })
          .then(() => {
            if (signal.aborted) return;
            turns.finish(ticket);
            if (replacement) {
              void play(switched, ["switch", next]);
              return;
            }
            draw();
            root
              .querySelector<HTMLButtonElement>('[data-actor="' + next + '"]')
              ?.focus({ preventScroll: true });
            say(
              state.heroes[next].name +
                " is active. Use a skill or match tiles.",
            );
          });
      }
      if (button.dataset.target !== undefined) {
        state.target = Number(button.dataset.target);
        renderHud();
      }
      if (button.dataset.skill !== undefined)
        void play(useSkill(state, Number(button.dataset.skill)), ["skill"]);
      if (button.dataset.ultimate !== undefined)
        void play(useUltimate(state), ["ultimate"]);
      if (button.dataset.hint !== undefined) {
        selected = null;
        hint = legalMoves(state.board)[0] ?? [];
        renderBoard();
        say("Swap the two highlighted tiles.");
      }
      if (button.dataset.reset !== undefined) {
        clock.reset();
        state = makeBattle(++seed);
        moves = [];
        root.querySelector("#b-result")!.replaceChildren();
        selected = null;
        draw();
        if (playInitiative()) return;
        say(
          drill
            ? "Try the two highlighted sigils."
            : "Select a pet, then match 3 or more sigils.",
        );
      }
    },
    { signal },
  );
  board.addEventListener(
    "pointerdown",
    (e) => {
      const el = (e.target as Element).closest<HTMLElement>("[data-cell]");
      if (
        !el ||
        state.pendingEnemyIndex !== undefined ||
        turns.busy ||
        state.status !== "active" ||
        (!e.isPrimary && e.pointerType)
      )
        return;
      if (e.isTrusted) el.setPointerCapture(e.pointerId);
      drag = {
        index: Number(el.dataset.cell),
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY,
      };
    },
    { signal },
  );
  function cellUnderPointer(e: PointerEvent): number {
    const cell = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLButtonElement>("[data-cell]");
    return cell && board.contains(cell) ? Number(cell.dataset.cell) : -1;
  }
  board.addEventListener(
    "pointermove",
    (e) => {
      if (
        !drag ||
        e.pointerId !== drag.pointerId ||
        turns.busy ||
        Math.max(Math.abs(e.clientX - drag.x), Math.abs(e.clientY - drag.y)) <
          18
      )
        return;
      if (!aimPrism(drag.index, cellUnderPointer(e)) && prismTarget !== null) {
        prismTarget = null;
        renderBoard();
      }
    },
    { signal },
  );
  board.addEventListener(
    "pointerup",
    (e) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      if (turns.busy || clock.expireIfDue()) {
        drag = null;
        return;
      }
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y,
        from = drag.index;
      drag = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      const to =
        from +
        (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * SIZE);
      suppressClick = true;
      setTimeout(() => {
        suppressClick = false;
      }, 0);
      const end = cellUnderPointer(e);
      if (aimPrism(from, end)) return;
      if (
        state.board[from]?.kind === "prism" ||
        state.board[to]?.kind === "prism"
      ) {
        selected = null;
        renderBoard();
        return;
      }
      void play(swapTiles(state, from, to), ["swap", from, to]);
    },
    { signal },
  );
  board.addEventListener(
    "pointercancel",
    (e) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      drag = null;
      selected = null;
      renderBoard();
    },
    { signal },
  );
  board.addEventListener(
    "keydown",
    (e) => {
      const index = Number(
        (e.target as HTMLElement).closest<HTMLElement>("[data-cell]")?.dataset
          .cell,
      );
      if (turns.busy || !Number.isInteger(index)) return;
      if (e.key === "Escape") {
        selected = null;
        hint = [];
        renderBoard();
        return;
      }
      const step = (
        {
          ArrowLeft: -1,
          ArrowRight: 1,
          ArrowUp: -SIZE,
          ArrowDown: SIZE,
        } as Record<string, number>
      )[e.key];
      if (!step) return;
      e.preventDefault();
      const next = index + step;
      if (adjacent(index, next))
        board
          .querySelector<HTMLButtonElement>(`[data-cell="${next}"]`)
          ?.focus();
    },
    { signal },
  );
  function setMotion(enabled: boolean) {
    motion = enabled;
    const button = root.querySelector<HTMLButtonElement>("[data-motion]")!;
    button.textContent = motion ? "Motion: On" : "Motion: Off";
    button.setAttribute("aria-pressed", String(motion));
    document.body.classList.toggle("b-reduced", !motion);
    if (!motion) {
      // The same computed outcome is committed for practice and campaign.
      turns.skipPlayback();
      renderer.stop();
      root.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    }
    battleMotion.sync();
  }
  reduced.addEventListener(
    "change",
    (event) => {
      if (event.matches) setMotion(false);
    },
    { signal },
  );
  window.addEventListener(
    "pagehide",
    (event) => {
      if (!event.persisted) {
        controller.abort();
      }
    },
    { signal },
  );
  function playInitiative() {
    if (!firstTurn) return false;
    const turn = firstTurn;
    firstTurn = undefined;
    state = turn.frames[0].state;
    say("Enemy moves first · higher SPD or a tied initiative roll.");
    void play(turn);
    return true;
  }
  document.body.classList.toggle("b-reduced", !motion);
  draw();
  if (params.get("renderer") !== "dom") {
    void import("./pixi-board")
      .then(async ({ createPixiBoard }) => {
        if (signal.aborted) return;
        const candidate = await createPixiBoard(
          board,
          cells,
          () => {
            // Recover the current snapshot even if the GPU context disappears mid-turn.
            pendingRenderer?.destroy();
            pendingRenderer = undefined;
            if (board.dataset.renderer !== "pixi" || signal.aborted) return;
            renderer.destroy();
            renderer = createDomBoard(cells);
            board.dataset.renderer = "dom";
            renderBoard();
          },
          signal,
        );
        if (signal.aborted) {
          candidate.destroy();
          return;
        }
        pendingRenderer = candidate;
        if (!turns.busy) renderBoard();
      })
      .catch((error) => {
        if (!signal.aborted)
          console.warn("Battle renderer unavailable; using DOM.", error);
      });
  }
  if (!playInitiative() && opening)
    say("Your team moves first. " + encounter!.hint);
}
