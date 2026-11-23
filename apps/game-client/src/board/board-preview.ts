import {
  SIZE,
  adjacent,
  createPractice,
  DEFAULT_PRACTICE,
  type PracticeOptions,
  type Species,
  type Element as BattleElement,
  legalMoves,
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
import { PETS } from "./pet-art";
import {
  OPENING,
  createOpeningBattle,
  type OpeningMove,
} from "@gemora/game-core/opening";
import { players } from "../api/players";
import { errorMessage } from "../api/http";
import { renderPracticeHud, settingsMarkup } from "./practice-ui";
import { createBattleMotion } from "./battle-motion";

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
    desc: "Swap with a tile to collect all tiles of that type, keeping their effects.",
  },
};
const art = (kind: keyof typeof info) => `/art/board/tile-${kind}-v1.webp`;
const specialName = {
  none: "",
  row: "Row Charge",
  column: "Column Charge",
  burst: "Burst 3×3",
  prism: "Prism",
};
const image = (kind: keyof typeof info, cls = "") =>
  `<img class="${cls}" src="${art(kind)}" width="160" height="160" alt="" draggable="false">`;

export function startBoardPreview(opening?: {
  stage: number;
  team: Species[];
}): void {
  const encounter = opening && OPENING[opening.stage - 1];
  let moves: OpeningMove[] = [];
  const makeBattle = (seed: number) =>
    opening
      ? createOpeningBattle(opening.stage, opening.team)
      : createPractice(seed, options);
  const root = document.querySelector<HTMLDivElement>("#app")!;
  const params = new URLSearchParams(location.search);
  const initialSeed = Number(params.get("seed")) || 17011;
  let options: PracticeOptions = structuredClone(DEFAULT_PRACTICE);
  let state = makeBattle(initialSeed),
    selected: number | null = null;
  let busy = false,
    hint: number[] = [],
    seed = initialSeed;
  let generation = 0,
    drag: { index: number; x: number; y: number } | null = null,
    suppressClick = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let motion = !reduced.matches;
  const controller = new AbortController();
  const signal = controller.signal;
  const pause = (ms: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, motion ? ms : 0));
  document.documentElement.lang = "en";
  document.body.classList.add("board-page");
  document.body.classList.toggle("b-forest-battle", Boolean(opening));
  document.title = (encounter?.title ?? "Training") + " · Gemora";
  root.innerHTML = `<main class="b-shell">
    <header class="b-header"><a class="b-home" href="${opening ? "/campaign?realm=nature" : location.search.includes("preview=") ? "/?preview=home" : "/home"}" aria-label="${opening ? "Back to Whispering Woods" : "Back to island"}">‹</a><div class="b-heading"><span>${opening ? "WHISPERING WOODS" : "GEMORA · TRAINING GROUNDS"}</span><h1>${encounter?.title ?? "Training Grounds"}</h1></div><div class="b-header-actions">${opening ? "" : '<button class="b-button" data-settings>⚙ <span>Team & targets</span></button>'}<button class="b-button b-reset" data-reset aria-label="Reset session">↻ <span>Reset</span></button></div></header>
    <section class="b-battle-hud" aria-label="Battle stats"><div id="b-player-hud"></div><div class="b-turn-medal"><span>TURN</span><strong id="b-turn">1</strong><small>${opening ? "STORY" : "PRACTICE"}</small></div><div id="b-target-hud"></div></section>
    <section class="b-stage" aria-label="${opening ? "Forest encounter" : "Training arena"}"><div class="b-pet-side"><div id="b-pet-stage" class="b-fighter-side b-pet-stage"></div><nav id="b-pet-switch" aria-label="Switch active pet"></nav></div><section class="b-arena" aria-label="${opening ? "Encounter board" : "Training board"}"><div class="b-board-head"><span>BATTLE SIGILS · 7 × 7</span><span id="b-phase">Your turn</span></div><div class="b-frame"><div id="b-board" class="b-board" role="group" aria-label="Board with 7 rows and 7 columns"></div></div><div id="b-rage" class="b-rage-panel"></div></section><div id="b-dummy-stage" class="b-fighter-side b-dummy-stage"></div></section>
    <div class="b-command-line"><button class="b-button b-hint" data-hint>✦ Hint</button><p id="b-message" role="status" aria-live="polite">${encounter?.hint ?? "Match 3 sigils, use skills, or switch your active pet."}</p><button class="b-motion" data-motion aria-label="Motion effects" aria-pressed="${motion}">${motion ? "Motion: On" : "Motion: Off"}</button></div>
    <div id="b-result" class="b-result" role="status"></div><section id="b-skills" aria-label="Active pet skills"></section><dialog id="b-settings" aria-labelledby="b-settings-title"></dialog>
  </main>`;
  const board = root.querySelector<HTMLElement>("#b-board")!;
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
      if (busy) return;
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
      state = createPractice(++seed, options);
      selected = null;
      hint = [];
      draw();
      say("Select a pet and match tiles to test your team.");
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
        input.dataset.switchRule === undefined
      )
        return;
      if (busy) {
        renderHud();
        return;
      }
      state = setPracticeSwitchCooldown(state, input.checked);
      options = structuredClone(state.practice!.options);
      renderHud();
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
  function tileMarkup(tile: Tile, index: number): string {
    const name = info[tile.kind].name,
      special = tile.special;
    return `<button class="b-tile ${special !== "none" ? `b-${special}` : ""}" data-cell="${index}" data-tile="${tile.id}" data-kind="${tile.kind}" data-special="${special}" aria-label="Row ${Math.floor(index / SIZE) + 1}, column ${(index % SIZE) + 1}: ${name}${special !== "none" ? `, ${specialName[special]}` : ""}" aria-pressed="false" title="${name}: ${info[tile.kind].desc}">${image(tile.kind)}${special !== "none" && special !== "prism" ? `<img class="b-modifier" src="/art/board/${special === "row" ? "charge-h" : special === "column" ? "charge-v" : "burst"}.svg" alt="">` : ""}</button>`;
  }
  function renderBoard(frame?: Frame): void {
    const positions = new Map(
      [...board.querySelectorAll<HTMLElement>("[data-tile]")].map((el) => [
        el.dataset.tile!,
        el.getBoundingClientRect(),
      ]),
    );
    const focused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement.dataset.cell
        : undefined;
    board.innerHTML = state.board
      .map((t, i) => (t ? tileMarkup(t, i) : "<div></div>"))
      .join("");
    board.setAttribute("aria-busy", String(busy));
    board.querySelectorAll<HTMLButtonElement>("[data-cell]").forEach((el) => {
      const i = Number(el.dataset.cell);
      el.disabled = busy || state.status !== "active";
      el.classList.toggle("b-selected", i === selected);
      el.classList.toggle("b-hinted", hint.includes(i));
      el.setAttribute("aria-pressed", String(i === selected));
      if (frame?.removed.includes(i)) el.classList.add("b-clearing");
      if (motion && (frame?.stage === "swap" || frame?.stage === "fall")) {
        const old = positions.get(el.dataset.tile!),
          current = el.getBoundingClientRect();
        const dx = old ? old.left - current.left : 0,
          dy = old ? old.top - current.top : -current.height;
        if (dx || dy)
          el.animate(
            [
              { transform: `translate(${dx}px,${dy}px)`, opacity: old ? 1 : 0 },
              { transform: "translate(0,0)", opacity: 1 },
            ],
            {
              duration: frame.stage === "swap" ? 180 : 240,
              easing: "ease-out",
            },
          );
      }
    });
    if (focused !== undefined && !busy)
      board
        .querySelector<HTMLButtonElement>(`[data-cell="${focused}"]`)
        ?.focus({ preventScroll: true });
  }
  function renderHud(): void {
    renderPracticeHud(root, state, busy, options, opening?.stage);
    battleMotion.sync();
  }
  function draw(frame?: Frame): void {
    renderHud();
    renderBoard(frame);
  }
  async function play(outcome: Outcome, move: OpeningMove): Promise<void> {
    const focusedCell =
      document.activeElement instanceof HTMLElement
        ? document.activeElement.dataset.cell
        : undefined;
    selected = null;
    hint = [];
    if (!outcome.ok) {
      say(outcome.reason!);
      renderBoard();
      return;
    }
    if (opening) moves.push(move);
    busy = true;
    const token = ++generation;
    for (const frame of outcome.frames) {
      if (token !== generation) return;
      state = frame.state;
      draw(frame);
      const effects = battleMotion.show(frame);
      if (frame.effects.length) {
        const lines = frame.effects.map((e) => e.text);
        say(lines.join(" · "));
      }
      await Promise.all([
        effects,
        pause(
          frame.stage === "clear"
            ? 380
            : frame.stage === "enemy" || frame.stage === "skill"
              ? 550
              : 210,
        ),
      ]);
    }
    if (token !== generation) return;
    state = outcome.state;
    busy = false;
    draw();
    if (focusedCell !== undefined)
      board
        .querySelector<HTMLButtonElement>(`[data-cell="${focusedCell}"]`)
        ?.focus({ preventScroll: true });
    if (state.status === "active")
      say("Your turn · match tiles, use skills or switch pets.");
    else if (opening && state.status === "won") {
      await saveVictory();
    } else
      say(
        state.status === "won"
          ? "Victory! Training does not grant account rewards."
          : "Your team is out of HP. Reset or change the setup to continue.",
      );
  }
  async function saveVictory() {
    if (!opening || busy) return;
    busy = true;
    renderHud();
    const result = root.querySelector<HTMLElement>("#b-result")!;
    result.replaceChildren();
    say("Victory! Saving your progress…");
    try {
      await players.completeOpening(opening.stage, moves);
      say(
        opening.stage === 1
          ? "Victory! Leafwing joined your collection."
          : "Victory! Opening encounters complete.",
      );
      result.innerHTML =
        '<a class="b-button" href="/campaign?realm=nature">Return to Whispering Woods</a>';
    } catch (error) {
      say(errorMessage(error));
      result.innerHTML =
        '<button class="b-button" data-retry-save>Retry saving victory</button>';
    } finally {
      busy = false;
      renderHud();
    }
  }
  function choose(index: number): void {
    if (busy || state.status !== "active") return;
    if (selected === null) {
      selected = index;
      hint = [];
      renderBoard();
      return;
    }
    if (selected === index) selected = null;
    else if (adjacent(selected, index)) {
      void play(swapTiles(state, selected, index), ["swap", selected, index]);
      return;
    } else selected = index;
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
        motion = reduced.matches ? false : !motion;
        button.textContent = motion ? "Motion: On" : "Motion: Off";
        button.setAttribute("aria-pressed", String(motion));
        document.body.classList.toggle("b-reduced", !motion);
        if (!motion)
          root.getAnimations({ subtree: true }).forEach((a) => a.cancel());
        battleMotion.sync();
        return;
      }
      if (busy) return;
      if (button.dataset.retrySave !== undefined) {
        void saveVictory();
        return;
      }
      if (button.dataset.settings !== undefined) {
        dialog.innerHTML = settingsMarkup(options);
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
        if (opening) moves.push(["switch", next]);
        busy = true;
        draw();
        say("Deploying " + state.heroes[next].name + "…");
        void battleMotion
          .switchPet(PETS[state.heroes[next].species].art, () => {
            state = switched.state;
            renderHud();
          })
          .then(() => {
            if (signal.aborted) return;
            busy = false;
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
        hint = legalMoves(state.board)[0] ?? [];
        renderBoard();
        say("Swap the two highlighted tiles.");
      }
      if (button.dataset.reset !== undefined) {
        state = makeBattle(++seed);
        moves = [];
        root.querySelector("#b-result")!.replaceChildren();
        selected = null;
        hint = [];
        draw();
        say("Select a pet, then match 3 or more sigils.");
      }
    },
    { signal },
  );
  board.addEventListener(
    "pointerdown",
    (e) => {
      const el = (e.target as Element).closest<HTMLElement>("[data-cell]");
      if (!el || busy || state.status !== "active") return;
      drag = { index: Number(el.dataset.cell), x: e.clientX, y: e.clientY };
    },
    { signal },
  );
  board.addEventListener(
    "pointerup",
    (e) => {
      if (!drag || busy) {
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
      void play(swapTiles(state, from, to), ["swap", from, to]);
    },
    { signal },
  );
  board.addEventListener(
    "pointercancel",
    () => {
      drag = null;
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
      if (busy || !Number.isInteger(index)) return;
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
  reduced.addEventListener(
    "change",
    (e) => {
      if (e.matches) {
        motion = false;
        document.body.classList.add("b-reduced");
        const button = root.querySelector<HTMLButtonElement>("[data-motion]")!;
        button.textContent = "Motion: Off";
        button.setAttribute("aria-pressed", "false");
        root.getAnimations({ subtree: true }).forEach((a) => a.cancel());
        battleMotion.sync();
      }
    },
    { signal },
  );
  window.addEventListener(
    "pagehide",
    (event) => {
      if (!event.persisted) {
        generation++;
        controller.abort();
      }
    },
    { signal },
  );
  document.body.classList.toggle("b-reduced", !motion);
  draw();
}
