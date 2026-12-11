import {
  SIZE,
  TURN_LIMIT_SECONDS,
  adjacent,
  createLesson,
  createPractice,
  DEFAULT_PRACTICE,
  fillPracticeRage,
  WOODS_BALANCE_RULES,
  type PracticeOptions,
  type Species,
  type TeamBuild,
  legalMoves,
  prismTargets,
  setPracticeSwitchCooldown,
  type Frame,
  type Outcome,
  type Tile,
} from "@gemora/game-core";
import "./battle-screen.css";
import {
  battleMotionEnabled,
  battleMotionMarkup,
  fpsMarkup,
  reducedMotionQuery,
  setBattleMotion,
  setShowFps,
  settingsHeaderMarkup,
  settingsSectionsMarkup,
  showFpsEnabled,
  showFpsMarkup,
  syncBattleMotionSetting,
} from "../app/display-settings";
import { measureBrowserFps } from "../app/frame-rate";
import { playSfx, preloadSfx, stopSfx } from "../app/sfx";
import { audioSettingsMarkup, bindAudioSettings } from "../app/audio-settings";
import { setMusicScene } from "../app/music";
import { svg } from "../app/icons";
import { realms } from "../campaign/realms";
import { woodsDemoUrl, woodsDemoExitUrl } from "../campaign/woods-demo";
import {
  OPENING,
  applyOpeningMove,
  createStoryBattle,
  openingEncounter,
  type StoryEncounter,
  type OpeningMove,
  victoryStars,
  type WoodsReceipt,
} from "@gemora/game-core/opening";
import { winWoodsPreview } from "../campaign/woods-demo";
import { players } from "../api/players";
import { errorMessage } from "../api/http";
import { renderPracticeHud } from "./ui/practice-ui";
import { bindPracticeSetup, type PracticeDrill } from "./ui/practice-setup";
import { createTurnClock } from "./ui/turn-clock";
import { bindPetWheel } from "./ui/pet-wheel";
import { createBattleMotion } from "./effects/battle-motion";
import { BattleController } from "./battle-controller";
import { createVictoryDialog } from "./ui/victory-dialog";
import { createPauseDialog } from "./ui/pause-dialog";
import { BoardFrameRate } from "./rendering/board-frame-rate";
import {
  createDomBoard,
  modifiers,
  type BoardRenderer,
} from "./rendering/board-renderer";

import {
  info,
  specialName,
  bonusNames,
  image,
  rewardNames,
} from "./ui/gem-labels";
import { createBattlePresenter } from "./battle-presenter";

export function startBattleScreen(
  opening?: {
    stage: number;
    team: Species[];
    builds?: TeamBuild;
    battleId?: string;
    seed?: number;
    rules?: number;
    demo?: StoryEncounter;
  },
  practiceBuilds?: TeamBuild,
): void {
  const encounter =
    opening?.demo ??
    (opening && openingEncounter(opening.stage, opening.rules));
  const realm = realms.find((r) => r.id === encounter?.realm);
  const mapUrl = opening?.demo
    ? woodsDemoUrl()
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
  let drill: PracticeDrill = null;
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
        seed,
        opening.rules ?? (opening.demo ? WOODS_BALANCE_RULES : undefined),
      );
    }
    const battle = createPractice(seed, options, practiceBuilds);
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
  // Persisted battles always use the server's seed. Local modes may pin a
  // uint32 seed for debugging. Only a new session consumes fresh entropy.
  const requestedSeed = params.get("seed");
  const debugSeed =
    requestedSeed?.trim() &&
    Number.isInteger(Number(requestedSeed)) &&
    Number(requestedSeed) >= 0 &&
    Number(requestedSeed) <= 0xffffffff
      ? Number(requestedSeed)
      : undefined;
  const newSeed = () =>
    debugSeed ?? crypto.getRandomValues(new Uint32Array(1))[0];
  const initialSeed =
    opening?.seed ?? (opening && !opening.demo ? encounter!.seed : newSeed());
  let options: PracticeOptions = structuredClone(DEFAULT_PRACTICE);
  let state = makeBattle(initialSeed),
    selected: number | null = null;
  let prismTarget: number | null = null;
  let drag: { index: number; pointerId: number; x: number; y: number } | null =
      null,
    suppressClick = false;
  let cancelInvalidSwap: (() => void) | undefined;
  const reduced = matchMedia(reducedMotionQuery);
  let motion = battleMotionEnabled() && !reduced.matches;
  const frameRate = new BoardFrameRate();
  const controller = new AbortController();
  const signal = controller.signal;
  preloadSfx("board", "battle", "skills", "rewards", "ui/blocked");
  bindAudioSettings(root, signal);
  setMusicScene(opening ? "battle" : undefined);
  signal.addEventListener("abort", () => setMusicScene(undefined), {
    once: true,
  });
  let leaveUrl: string | undefined;
  const meadowBattle = realm?.id === "nature";
  const sharedLayout = meadowBattle || !opening;
  let showMatchGuide = false;
  const turns = new BattleController(
    signal,
    opening
      ? {
          allowed: () => state.status === "active",
          show: () => {
            stopSfx();
            frameRate.endSegment();
            syncLiveFps();
            pauseMenu?.show(leaveUrl, showMatchGuide);
            renderHud();
          },
        }
      : undefined,
  );
  const pause = (ms: number) => turns.pause(motion ? ms : 0);
  document.documentElement.lang = "en";
  document.body.classList.add("board-page");
  document.body.classList.toggle("b-forest-battle", Boolean(opening));
  document.body.classList.toggle("b-meadow-battle", meadowBattle);
  document.body.classList.toggle("b-battle-layout", sharedLayout);
  if (realm)
    document.body.style.setProperty(
      "--encounter-background",
      meadowBattle
        ? 'url("/art/battle/nature-meadow-grass.webp")'
        : `url("/art/campaign/${realm.id}.webp")`,
    );
  document.title = (encounter?.title ?? "Training") + " · Gemora";
  const backLink = `<a class="b-home" href="${returnUrl}" aria-label="${realm ? `Back to ${realm.name}` : "Back to island"}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></a>`;
  const heading = `<div class="b-heading"><h1>${encounter?.title ?? "Training Grounds"}</h1></div>`;
  const pauseButton =
    '<button class="b-button b-pause-trigger" data-pause aria-label="Pause battle" title="Pause"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg></button>';
  const teamButton =
    '<button class="b-button" data-settings aria-haspopup="dialog" aria-label="Practice Setup"><span>Practice Setup</span></button>';
  const settingsButton = `<button type="button" class="b-button b-display-settings-trigger" data-display-settings aria-label="Settings" title="Settings">${svg("settings")}</button>`;
  const resetButton =
    '<button class="b-button b-reset" data-reset aria-label="Reset session"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11a8 8 0 1 1 2 6m-2-6V5m0 6h6"/></svg><span>Reset</span></button>';
  root.innerHTML = `<main class="b-shell">
    <header class="b-header"><div class="b-title-plaque">${backLink}${heading}</div><div class="b-header-actions">${opening?.demo ? `<a class="b-button b-demo-exit" href="${woodsDemoExitUrl()}">Exit demo</a>` : ""}${opening ? pauseButton : teamButton + settingsButton}${meadowBattle ? "" : resetButton}</div></header>
    <section class="b-battle-hud" aria-label="Battle stats"><details id="b-player-hud" class="b-stat-card"><summary></summary><div class="b-stat-details"></div></details><div class="b-turn-medal"><span>TURN</span><strong id="b-turn">1</strong><div class="b-turn-clock" role="timer" aria-label="${opening ? "Turn time remaining" : "Unlimited practice time"}"><img src="/art/board/icons/turn-clock.svg" width="26" height="26" alt=""><b></b></div><small>${opening?.demo ? "DEMO" : opening ? "STORY" : "PRACTICE"}</small></div><details id="b-target-hud" class="b-stat-card"><summary></summary><div class="b-stat-details"></div></details></section>
    <section class="b-stage" aria-label="${realm ? `${realm.name} encounter` : "Training arena"}"><div class="b-pet-side"><div id="b-pet-stage" class="b-fighter-side b-pet-stage"></div><nav id="b-pet-switch" aria-label="Switch active pet"></nav></div><section class="b-arena" aria-label="${opening ? "Encounter board" : "Training board"}"><div class="b-board-head"><span id="b-phase">Your turn</span></div><div class="b-frame"><div id="b-board" class="b-board" role="group" data-sfx-click="off" aria-label="Board with 7 rows and 7 columns"></div></div><div id="b-rage" class="b-rage-panel"></div></section><div id="b-dummy-stage" class="b-fighter-side b-dummy-stage"></div></section>
    <div class="b-command-line"><button class="b-button b-hint" data-hint>✦ Hint</button><p id="b-message" role="status" aria-live="polite">${encounter?.hint ?? "Match 3 sigils, use skills, or switch your active pet."}</p></div>
    <details class="b-match-guide"><summary>Match rules</summary><div class="b-match-rules"><ul><li>4 in a line collects three sigils and leaves an ×2 sigil of the same kind. It counts as two when collected.</li><li>T or L creates an instant burst. It collects the matched sigils and the 3×3 area around the junction.</li><li>5+ in a line instantly collects all sigils of the matched kind on the board.</li></ul><p>Falling matches collect their sigils. Your pet acts after the board settles.</p></div></details>
    <div class="b-action-dock"><div class="b-combat-status" data-combat-status hidden></div><section id="b-skills" aria-label="Active pet skills"></section></div><dialog id="b-settings" aria-labelledby="b-settings-title"></dialog>
  </main>`;
  const liveFps = document.createElement("span");
  liveFps.className = "b-live-fps";
  liveFps.hidden = true;
  root.querySelector(".b-header-actions")!.prepend(liveFps);
  let stopLiveFps: (() => void) | undefined;
  signal.addEventListener("abort", syncLiveFps, { once: true });
  const guide = root.querySelector<HTMLDetailsElement>(".b-match-guide")!;
  let practiceGuide: HTMLDialogElement | undefined;
  if (sharedLayout) {
    const commands = root.querySelector(".b-command-line")!;
    commands.before(root.querySelector(".b-action-dock")!);
    if (!meadowBattle) {
      practiceGuide = document.createElement("dialog");
      practiceGuide.className = "b-pause-dialog";
      practiceGuide.setAttribute("aria-labelledby", "b-practice-guide-title");
      practiceGuide.innerHTML =
        '<h2 id="b-practice-guide-title">Match rules</h2>';
      practiceGuide.append(guide.querySelector(".b-match-rules")!);
      practiceGuide.insertAdjacentHTML(
        "beforeend",
        '<form method="dialog"><button class="b-pause-primary">Close</button></form>',
      );
      root.append(practiceGuide);
    }
    const rage = root.querySelector("#b-rage")!;
    const boardTools = document.createElement("div");
    boardTools.className = "b-board-tools";
    rage.before(boardTools);
    boardTools.append(commands.querySelector("[data-hint]")!, rage);
    boardTools.insertAdjacentHTML(
      "beforeend",
      '<button type="button" class="b-button b-guide-trigger" data-match-guide aria-label="Match rules" title="Match rules">?</button>',
    );
    root.querySelector(".b-turn-medal > span")!.textContent = "Turn";
    guide.remove();
  }
  const victory = encounter
    ? createVictoryDialog(root, encounter.title)
    : undefined;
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
  const closePetWheel = bindPetWheel(nav, signal);
  const clock = createTurnClock(
    root.querySelector<HTMLElement>(".b-turn-clock")!,
    TURN_LIMIT_SECONDS[opening ? "pve" : "practice"],
    () => {
      drag = null;
      closePetWheel();
      cancelInvalidSwap?.();
      execute(["timeout"]);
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
    frameRate.cancel();
    pendingRenderer?.destroy();
    renderer.destroy();
  });
  const dialog = root.querySelector<HTMLDialogElement>("#b-settings")!;
  const practiceSettings = opening
    ? undefined
    : document.createElement("dialog");
  if (practiceSettings) {
    practiceSettings.className = "settings-panel";
    practiceSettings.setAttribute(
      "aria-labelledby",
      "b-display-settings-title",
    );
    root.append(practiceSettings);
  }
  const battleMotion = createBattleMotion(root, () => motion, signal);
  const pauseMenu = opening
    ? createPauseDialog(root, signal, {
        mapUrl: returnUrl,
        settings: displaySettingsMarkup,
        matchRules: meadowBattle
          ? guide.querySelector(".b-match-rules")!.innerHTML
          : undefined,
        restart: meadowBattle ? () => location.reload() : undefined,
        resume: () => {
          leaveUrl = undefined;
          showMatchGuide = false;
          turns.resume();
          syncLiveFps();
          draw();
        },
        leave: (url) => {
          controller.abort();
          location.assign(url);
        },
      })
    : undefined;

  function boardFpsText() {
    if (!motion) return "Motion is off";
    const last = frameRate.last;
    if (!last) return "Play a move to measure";
    return last.source === "pixi" ? `${last.fps} FPS` : `≈ ${last.fps} FPS`;
  }
  function boardFpsLabel() {
    return frameRate.last?.source === "dom" && motion
      ? "Last board animation (estimated)"
      : "Last board animation";
  }
  function displaySettingsMarkup() {
    const display =
      battleMotionMarkup(motion, reduced.matches) +
      showFpsMarkup() +
      fpsMarkup(boardFpsLabel(), boardFpsText());
    return `<div class="settings-panel-body">${settingsSectionsMarkup(display, audioSettingsMarkup())}</div>`;
  }
  function syncLiveFps() {
    const enabled = showFpsEnabled();
    const setting = root.querySelector<HTMLInputElement>("[data-show-fps]");
    if (setting) setting.checked = enabled;
    const active =
      enabled && !document.hidden && !turns.paused && !signal.aborted;
    liveFps.hidden = !active;
    if (!active) {
      stopLiveFps?.();
      stopLiveFps = undefined;
    } else if (!stopLiveFps) {
      liveFps.textContent = "– FPS";
      stopLiveFps = measureBrowserFps(500, (fps) => {
        const label = `${fps} FPS`;
        if (liveFps.textContent !== label) liveFps.textContent = label;
      });
    }
  }
  function syncDisplaySettings() {
    syncBattleMotionSetting(root, motion, reduced.matches);
    const fps = root.querySelector("[data-settings-fps]");
    if (fps) {
      fps.textContent = boardFpsText();
      root.querySelector("[data-settings-fps-label]")!.textContent =
        boardFpsLabel();
    }
  }

  function requestPause(destination?: string, guide = false) {
    if (!pauseMenu || state.status !== "active") return;
    // Expiry wins if the turn was already over when Pause was pressed.
    clock.expireIfDue();
    leaveUrl = destination;
    showMatchGuide = guide;
    drag = null;
    selected = null;
    prismTarget = null;
    hint = [];
    closePetWheel();
    turns.requestPause();
    renderHud();
  }
  // All in-game links returning to level selection share the leave guard.
  root.addEventListener(
    "click",
    (event) => {
      const anchor = (event.target as Element).closest<HTMLAnchorElement>(
        "a[href]",
      );
      if (
        !opening ||
        !anchor ||
        !(
          anchor.classList.contains("b-home") ||
          anchor.classList.contains("b-demo-exit") ||
          anchor.href === new URL(returnUrl, location.href).href
        )
      )
        return;
      event.preventDefault();
      if (state.status === "active") requestPause(anchor.href);
      else if (window.confirm("Return to level selection?"))
        location.assign(anchor.href);
    },
    { signal },
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) {
        frameRate.cancel();
        requestPause();
      }
      syncLiveFps();
    },
    { signal },
  );
  window.addEventListener("pageshow", syncLiveFps, { signal });
  syncLiveFps();
  document.addEventListener(
    "keydown",
    (event) => {
      if (
        event.key !== "Escape" ||
        !opening ||
        turns.paused ||
        event.defaultPrevented
      )
        return;
      if (nav.classList.contains("wheel-open")) {
        closePetWheel();
        return;
      }
      event.preventDefault();
      requestPause();
    },
    { signal },
  );
  const openSetup = bindPracticeSetup(dialog, signal, (draft, boardDrill) => {
    if (turns.busy) return;
    options = draft;
    drill = boardDrill;
    dialog.close();
    resetSession("Select a pet and match tiles to test your team.");
  });
  root.addEventListener(
    "change",
    (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement)) return;
      if (input.matches("[data-show-fps]")) {
        setShowFps(input.checked);
        syncLiveFps();
        return;
      }
      if (input.matches("[data-battle-motion]")) {
        if (!reduced.matches) setBattleMotion(input.checked);
        setMotion();
        return;
      }
      if (!input.matches("[data-switch-rule]")) return;
      if (turns.busy) {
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
    // Fate Prism clears the original gems in this wave, so it only shows
    // the caption and affected cells. The renderer owns persistent doubles.
    for (const bonus of frame.bonuses ?? []) {
      const badge = document.createElement("span");
      badge.className = "b-burst-bonus";
      badge.dataset.matchSpecial = bonus.special;
      const label = bonusNames[bonus.special];
      badge.innerHTML = bonus.extra
        ? image(bonus.kind) + `+${bonus.extra}`
        : label;
      badge.setAttribute(
        "aria-label",
        bonus.extra
          ? `${label}: +${bonus.extra} ${rewardNames[bonus.kind]}`
          : label,
      );
      const anchor = cells[bonus.at];
      anchor.append(badge);
      let mark: HTMLImageElement | undefined;
      if (bonus.special === "burst") {
        mark = document.createElement("img");
        mark.className = "b-modifier b-match-effect";
        mark.src = `/art/board/${modifiers[bonus.special]}.svg`;
        mark.alt = "";
        badge.before(mark);
        if (motion) void renderer.pulse(bonus.at, false, 150);
      }
      const affected = bonus.cells.map((index) => cells[index]);
      affected.forEach((cell) => cell.classList.add("b-match-hit"));
      window.setTimeout(() => {
        mark?.remove();
        badge.remove();
        affected.forEach((cell) => cell.classList.remove("b-match-hit"));
      }, 650);
    }
    for (const index of frame.removed) {
      const tile = frame.state.board[index];
      if (tile?.special !== "burst" && tile?.special !== "double") continue;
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
    const pauseButton = root.querySelector<HTMLButtonElement>("[data-pause]");
    if (pauseButton) {
      pauseButton.classList.toggle("is-pending", turns.pausing);
      pauseButton.setAttribute(
        "aria-label",
        turns.pausing ? "Pausing after current effect" : "Pause battle",
      );
      pauseButton.disabled = state.status !== "active";
    }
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
    // A rejected swap is only visual feedback and still uses decision time.
    const clockRunning =
      !turns.busy ||
      (cancelInvalidSwap !== undefined && !turns.pausing && !turns.paused);
    clock.sync(
      state.turn,
      clockRunning &&
        state.status === "active" &&
        state.pendingEnemyIndex === undefined,
    );
  }
  function resetSession(message: string) {
    stopSfx();
    clock.reset();
    frameRate.reset();
    state = makeBattle(newSeed());
    moves = [];
    selected = null;
    prismTarget = null;
    draw();
    if (playInitiative()) return;
    say(drill ? "Try the two highlighted sigils." : message);
  }
  function draw(): void {
    renderHud();
    renderBoard();
  }
  function execute(command: OpeningMove): void {
    void play(applyOpeningMove(state, command), command);
  }
  async function play(outcome: Outcome, move?: OpeningMove): Promise<void> {
    const wasActive = state.status === "active";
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
        const cancel = () => {
          cancelInvalidSwap = undefined;
          turns.skipPlayback();
          renderer.stop();
          state = original;
          turns.finish(ticket);
        };
        cancelInvalidSwap = cancel;
        state = { ...state, board: swapped };
        draw();
        if (cancelInvalidSwap !== cancel) return;
        await animateTravel(original.board, false, b);
        // A timeout restores the board and takes the lock before enemy playback.
        if (cancelInvalidSwap !== cancel || signal.aborted) return;
        state = original;
        renderBoard();
        if (!ticket.aborted) {
          playSfx("board/invalid", {
            signal: AbortSignal.any([signal, ticket]),
          });
          await animateTravel(swapped, false, a, true);
        }
        if (cancelInvalidSwap !== cancel || signal.aborted) return;
        cancelInvalidSwap = undefined;
        turns.finish(ticket);
        if (clock.expireIfDue()) return;
        await turns.checkpoint();
        if (signal.aborted) return;
        draw();
        if (focusedCell !== undefined)
          cells[Number(focusedCell)]?.focus({ preventScroll: true });
      } else
        playSfx(move?.[0] === "swap" ? "board/invalid" : "ui/blocked", {
          signal,
        });
      renderBoard();
      return;
    }
    if (opening && move) moves.push(move);
    const timeoutNotice =
      move?.[0] === "timeout" ? "Time's up! You lost your turn." : "";
    if (timeoutNotice) say(timeoutNotice);
    // Announce the same earned rewards even if the player skips their animations.
    const summary = outcome.frames.flatMap((frame) =>
      frame.stage === "action" || frame.enemySkill
        ? frame.effects.map((effect) => effect.text)
        : frame.stage === "enemy" || frame.stage === "skill"
          ? frame.effects
              .filter((effect) => effect.equipmentSet)
              .map((effect) => effect.text)
          : state.practice && frame.stage === "ready"
            ? frame.effects
                .filter((effect) => effect.kind === "expire")
                .map((effect) => effect.text)
            : [],
    );
    const present = createBattlePresenter(
      {
        get state() {
          return state;
        },
        set state(next) {
          state = next;
        },
        get motion() {
          return motion;
        },
        get renderer() {
          return renderer;
        },
        signal,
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
      },
      move,
    );
    if (
      motion &&
      !document.hidden &&
      outcome.frames.some((f) => f.stage === "clear")
    )
      frameRate.start(board.dataset.renderer === "pixi" ? "pixi" : "dom");
    await turns.play(
      outcome.frames,
      (frame, ticket) =>
        frame.stage === "clear"
          ? frameRate.measureDomClear(() => present(frame, ticket))
          : present(frame, ticket),
      () => {
        state = outcome.state;
      },
    );
    if (signal.aborted) return;
    frameRate.finish();
    syncDisplaySettings();
    rewardTray.hidden = true;
    rewardTray.replaceChildren();
    tally.replaceChildren();
    draw();
    if (wasActive && state.status !== "active")
      playSfx(state.status === "won" ? "rewards/victory" : "rewards/defeat", {
        signal,
      });
    if (focusedCell !== undefined)
      board
        .querySelector<HTMLButtonElement>(`[data-cell="${focusedCell}"]`)
        ?.focus({ preventScroll: true });
    if (state.pendingEnemyIndex !== undefined) {
      root
        .querySelector<HTMLButtonElement>('[data-reserve="0"]')
        ?.focus({ preventScroll: true });
      say(
        [timeoutNotice, "Your pet fainted. Choose a pet to continue."]
          .filter(Boolean)
          .join(" "),
      );
    } else if (state.status === "active")
      say(
        [timeoutNotice, summary.join(" · ")].filter(Boolean).join(" ") ||
          "Your turn · match tiles, use skills or switch pets.",
      );
    else if (opening && state.status === "won") {
      victory?.show(victoryStars(state), motion);
      await saveVictory();
    } else
      say(
        [
          timeoutNotice,
          state.status === "won"
            ? "Victory! Training does not grant account rewards."
            : "Battle ended. Reset to try again.",
        ]
          .filter(Boolean)
          .join(" "),
      );
  }
  let demoVictory: WoodsReceipt | undefined;
  async function saveVictory() {
    if (!opening || !encounter || !victory || turns.busy) return;
    const next = OPENING[opening.stage];
    const nextUrl =
      next?.realm === encounter.realm
        ? `${mapUrl}&battle=${next.stage}`
        : undefined;
    // Re-enter through the start route so a replay gets a fresh battle ticket.
    const retryUrl = `${location.pathname}${location.search}${location.hash}`;
    if (opening.demo) {
      if (!demoVictory) {
        demoVictory = winWoodsPreview(opening.stage, victoryStars(state));
        const [{ demoEquipment }, { grantPreviewBerries }] = await Promise.all([
          import("../team/pet-equipment"),
          import("../team/pet-growth-preview"),
        ]);
        const gear = demoEquipment();
        for (const prize of demoVictory.prizes) {
          if (prize.kind === "stone") gear.addStones(prize.quantity);
          if (prize.kind === "scale") gear.grantScale();
          if (prize.kind === "berry") grantPreviewBerries(prize.quantity);
        }
      }
      victory.ready(
        returnUrl,
        retryUrl,
        nextUrl,
        demoVictory,
        "/?preview=home&summon=1",
      );
      return;
    }
    const ticket = turns.begin("saving");
    renderHud();
    victory.saving();
    try {
      const roster = await players.completeOpening(
        opening.stage,
        moves,
        opening.battleId,
      );
      if (ticket.aborted) return;
      victory.ready(
        returnUrl,
        retryUrl,
        roster.openingCleared >= opening.stage ? nextUrl : undefined,
        roster.victory,
        "/home?summon=1",
        roster.victory
          ? ""
          : [
              roster.reward === "leafwing"
                ? "Leafwing joined your collection!"
                : "",
              roster.scalesGranted ? "+1 Wild Drake Scale" : "",
            ]
              .filter(Boolean)
              .join(" · "),
      );
    } catch (error) {
      if (!ticket.aborted)
        victory.failed(errorMessage(error), () => void saveVictory());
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
      execute(["swap", selected, index]);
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
      if (button.dataset.pause !== undefined) {
        requestPause();
        return;
      }
      if (turns.paused) return;
      if (button.dataset.matchGuide !== undefined) {
        if (meadowBattle) requestPause(undefined, true);
        else if (!turns.busy) {
          closePetWheel();
          practiceGuide?.showModal();
        }
        return;
      }
      if (button.dataset.displaySettings !== undefined && practiceSettings) {
        closePetWheel();
        practiceSettings.innerHTML =
          settingsHeaderMarkup(
            "b-display-settings-title",
            `<form method="dialog"><button class="settings-panel-action" aria-label="Close">${svg("close")}</button></form>`,
          ) + displaySettingsMarkup();
        practiceSettings.showModal();
        return;
      }
      if (turns.busy || clock.expireIfDue()) return;
      if (button.dataset.settings !== undefined) {
        closePetWheel();
        openSetup(options, drill, button);
        return;
      }
      if (button.dataset.cell !== undefined) {
        if (suppressClick) return;
        choose(Number(button.dataset.cell));
      }
      if (button.dataset.actor !== undefined) {
        const next = Number(button.dataset.actor);
        if (next === state.actor) return;
        const command: OpeningMove = ["switch", next];
        const switched = applyOpeningMove(state, command);
        if (!switched.ok) {
          playSfx("ui/blocked", { signal });
          say(switched.reason!);
          return;
        }
        if (state.story && state.pendingEnemyIndex === undefined) {
          say("Switch committed. Enemy turn.");
          void play(switched, command);
          return;
        }
        const replacement = switched.frames.length > 0;
        if (opening && !replacement) moves.push(command);
        const ticket = turns.begin("switching");
        draw();
        say("Deploying " + state.heroes[next].name + "…");
        void battleMotion
          .switchPet(() => {
            playSfx("battle/switch", { signal });
            state = switched.frames[0]?.state ?? switched.state;
            renderHud();
          })
          .then(async () => {
            if (signal.aborted) return;
            turns.finish(ticket);
            await turns.checkpoint();
            if (signal.aborted) return;
            if (replacement) {
              void play(switched, command);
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
      if (button.dataset.skill !== undefined) execute(["skill"]);
      if (button.dataset.ultimate !== undefined) execute(["ultimate"]);
      if (button.dataset.fillRage !== undefined) {
        const charged = fillPracticeRage(state);
        if (charged === state) return;
        state = charged;
        renderHud();
        say("Rage full. Ultimate ready.");
        return;
      }
      if (button.dataset.hint !== undefined) {
        selected = null;
        hint = legalMoves(state.board)[0] ?? [];
        renderBoard();
        say("Swap the two highlighted tiles.");
      }
      if (button.dataset.reset !== undefined) {
        // A persisted PvE restart needs a new ticket and seed together.
        if (opening && !opening.demo) {
          location.reload();
          return;
        }
        resetSession("Select a pet, then match 3 or more sigils.");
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
      execute(["swap", from, to]);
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
        if (selected === null && hint.length === 0) return;
        e.preventDefault();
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
  function setMotion() {
    motion = battleMotionEnabled() && !reduced.matches;
    syncDisplaySettings();
    document.body.classList.toggle("b-reduced", !motion);
    if (!motion) {
      // The same computed outcome is committed for practice and campaign.
      frameRate.cancel();
      turns.skipPlayback();
      renderer.stop();
      root.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    }
    battleMotion.sync();
  }
  reduced.addEventListener("change", setMotion, { signal });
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
    void import("./rendering/pixi-board")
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
            frameRate.reset();
            renderer.destroy();
            renderer = createDomBoard(cells);
            board.dataset.renderer = "dom";
            syncDisplaySettings();
            renderBoard();
          },
          signal,
          (time, continues) => {
            if (!turns.paused) frameRate.recordPixiFrame(time, continues);
          },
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
