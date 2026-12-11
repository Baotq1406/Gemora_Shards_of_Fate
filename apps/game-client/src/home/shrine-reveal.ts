import "./shrine-reveal.css";
import type { createShrineSound } from "./shrine-sound";

export interface ShrineRewardCard {
  name: string;
  stars: 3 | 4 | 5;
  dragon: boolean;
  art: string;
  note: string;
}

/** Display an already drawn batch. The shrine owns the rolls, counters and duplicate rewards. */
export function mountShrineReveal(
  detail: HTMLElement,
  rewards: ShrineRewardCard[],
  motion: () => boolean,
  reducedMotion: MediaQueryList,
  sound: Pick<ReturnType<typeof createShrineSound>, "play" | "stop">,
  onComplete: (done: HTMLButtonElement) => void,
  signal: AbortSignal,
) {
  const cards = rewards.map(({ name, stars, dragon, art, note }, i) => {
    const container = dragon
      ? '<span class="shrine-hatch" aria-hidden="true"><i class="shrine-shell lid"></i><i class="shrine-shell base"></i></span>'
      : '<span class="shrine-chest" aria-hidden="true"><i class="shrine-chest-base"></i><i class="shrine-chest-lid"></i></span>';
    return `<article class="shrine-card" data-position="${i}" data-phase="sealed" data-reward-kind="${dragon ? "dragon" : "gear"}">
       <div class="shrine-flash" aria-hidden="true"></div>
       <div class="shrine-reward-rays" aria-hidden="true"></div>
       <div class="shrine-face" hidden aria-hidden="true">${art}<strong>${name}</strong><span class="stars" aria-label="${stars} stars">${"★".repeat(stars)}</span><small>${note}</small></div>
       <button type="button" class="shrine-reveal-button" data-sfx-click="off" aria-label="Open ${dragon ? "egg" : "chest"} ${i + 1}">
         ${container}<span class="shrine-reveal-label">${dragon ? "Hatch egg" : "Open chest"}</span>
       </button></article>`;
  });
  const header = document.createElement("header");
  header.className = "shrine-results-heading";
  const title = detail.querySelector("h2")!;
  header.append(title);
  header.insertAdjacentHTML(
    "beforeend",
    '<button type="button" class="shrine-skip" data-sfx-click="off">Skip</button>',
  );
  detail.prepend(header);
  title.focus();
  detail.insertAdjacentHTML(
    "beforeend",
    `<div class="shrine-results">${cards.join("")}</div>
     <footer class="shrine-result-actions"><output aria-live="polite"></output>
       <button data-action="replay" hidden>Replay</button><button data-action="back" hidden disabled>Done</button>
     </footer>`,
  );
  const tiles = Array.from(
    detail.querySelectorAll<HTMLElement>(".shrine-card"),
  );
  const skip = detail.querySelector<HTMLButtonElement>(".shrine-skip")!;
  const replay = detail.querySelector<HTMLButtonElement>(
    '[data-action="replay"]',
  )!;
  const done = detail.querySelector<HTMLButtonElement>('[data-action="back"]')!;
  const progress = detail.querySelector<HTMLOutputElement>("output")!;

  function update() {
    const count = tiles.filter((tile) => tile.dataset.phase === "open").length;
    const complete = count === tiles.length;
    progress.value = `${count} / ${tiles.length} revealed`;
    skip.hidden = complete;
    replay.hidden = !complete;
    done.hidden = !complete;
    done.disabled = !complete;
    if (complete) onComplete(done);
  }
  function open(tile: HTMLElement) {
    const i = Number(tile.dataset.position);
    tile.dataset.phase = "open";
    tile.dataset.stars = String(rewards[i].stars);
    const face = tile.querySelector<HTMLElement>(".shrine-face")!;
    face.hidden = false;
    face.removeAttribute("aria-hidden");
    tile.querySelector(".shrine-reveal-button")?.remove();
  }
  function advanceFocus() {
    (
      detail.querySelector<HTMLButtonElement>(
        ".shrine-reveal-button:not([aria-disabled])",
      ) ?? (skip.hidden ? done : skip)
    ).focus();
  }
  function settle(tile: HTMLElement) {
    if (signal.aborted || tile.dataset.phase === "open") return;
    const moveFocus =
      tile.contains(document.activeElement) || document.activeElement === skip;
    open(tile);
    update();
    if (moveFocus && (skip.hidden || document.activeElement !== skip))
      advanceFocus();
  }
  function animate(tile: HTMLElement, reward: ShrineRewardCard) {
    tile.dataset.phase = "opening";
    // Wait for this tile's actual CSS tracks. Cancelling, skipping or replacing the
    // panel can also settle them. A stale completion must never touch the next batch.
    const tracks = tile.getAnimations({ subtree: true });
    const duration = tracks[0]?.effect?.getTiming().duration;
    // The container and light tracks release together at 56% of the open animation.
    if (typeof duration === "number") {
      sound.play("summon/lift");
      sound.play(
        reward.dragon ? "summon/egg" : "summon/chest",
        duration * 0.46,
        0.7,
      );
      sound.play(`summon/reveal-${reward.stars}`, duration * 0.56);
    } else {
      sound.play(`summon/reveal-${reward.stars}`);
    }
    void Promise.allSettled(tracks.map((track) => track.finished)).then(() =>
      settle(tile),
    );
  }
  function finishAll() {
    sound.stop();
    tiles.forEach(open);
    update();
    done.focus();
  }
  skip.addEventListener("click", finishAll, { signal });
  signal.addEventListener("abort", sound.stop, { once: true });
  for (const [i, tile] of tiles.entries()) {
    const button = tile.querySelector<HTMLButtonElement>(
      ".shrine-reveal-button",
    )!;
    button.addEventListener(
      "click",
      () => {
        if (tile.dataset.phase !== "sealed") return;
        if (!motion()) {
          settle(tile);
          sound.play(`summon/reveal-${rewards[i].stars}`);
          return;
        }
        button.setAttribute("aria-disabled", "true");
        tile.dataset.stars = String(rewards[i].stars);
        tile.querySelector<HTMLElement>(".shrine-face")!.hidden = false;
        animate(tile, rewards[i]);
      },
      { signal },
    );
  }
  function motionChanged() {
    if (motion()) return;
    sound.stop();
    // Keep sealed rewards interactive while completing the ones already opening.
    for (const tile of tiles) {
      if (tile.dataset.phase === "opening") settle(tile);
    }
  }
  window.addEventListener("gemora-home-motion", motionChanged, { signal });
  reducedMotion.addEventListener("change", motionChanged, { signal });
  update();
}
