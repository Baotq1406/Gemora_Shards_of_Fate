import "./shrine-reveal.css";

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
  signal: AbortSignal,
) {
  const cards = rewards.map(({ name, stars, dragon, art, note }, i) => {
    const container = dragon
      ? '<span class="shrine-hatch" aria-hidden="true"><i class="shrine-shell lid"></i><i class="shrine-shell base"></i></span>'
      : '<span class="shrine-chest" aria-hidden="true"><i class="shrine-chest-base"></i><i class="shrine-chest-lid"></i></span>';
    return `<article class="shrine-card" data-position="${i}" data-phase="sealed" data-reward-kind="${dragon ? "dragon" : "gear"}">
       <div class="shrine-flash" aria-hidden="true"></div>
       <div class="shrine-face" hidden aria-hidden="true">${art}<strong>${name}</strong><span class="stars" aria-label="${stars} stars">${"★".repeat(stars)}</span><small>${note}</small></div>
       <button type="button" class="shrine-reveal-button" aria-label="Open ${dragon ? "egg" : "chest"} ${i + 1}">
         ${container}<span class="shrine-reveal-label">${dragon ? "Hatch egg" : "Open chest"}</span>
       </button></article>`;
  });
  detail.insertAdjacentHTML(
    "beforeend",
    `<div class="shrine-results">${cards.join("")}</div>
     <footer class="shrine-result-actions"><output aria-live="polite"></output>
       <button data-action="skip">Skip</button><button data-action="replay" hidden>Replay</button><button data-action="back">Done</button>
     </footer>`,
  );
  const tiles = Array.from(
    detail.querySelectorAll<HTMLElement>(".shrine-card"),
  );
  const skip = detail.querySelector<HTMLButtonElement>('[data-action="skip"]')!;
  const replay = detail.querySelector<HTMLButtonElement>(
    '[data-action="replay"]',
  )!;
  const progress = detail.querySelector<HTMLOutputElement>("output")!;

  function update() {
    const count = tiles.filter((tile) => tile.dataset.phase === "open").length;
    progress.value = `${count} / ${tiles.length} revealed`;
    skip.hidden = count === tiles.length;
    replay.hidden = !skip.hidden;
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
      ) ?? (skip.hidden ? replay : skip)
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
  function animate(tile: HTMLElement) {
    tile.dataset.phase = "opening";
    // Wait for this tile's actual CSS tracks. Cancelling, skipping or replacing the
    // panel can also settle them. A stale completion must never touch the next batch.
    const tracks = tile.getAnimations({ subtree: true });
    void Promise.allSettled(tracks.map((track) => track.finished)).then(() =>
      settle(tile),
    );
  }
  function finishAll() {
    const moveFocus =
      detail.querySelector(".shrine-reveal-button:focus") ||
      document.activeElement === skip;
    tiles.forEach(open);
    update();
    if (moveFocus) replay.focus();
  }
  skip.addEventListener("click", finishAll, { signal });
  for (const [i, tile] of tiles.entries()) {
    const button = tile.querySelector<HTMLButtonElement>(
      ".shrine-reveal-button",
    )!;
    button.addEventListener(
      "click",
      () => {
        if (tile.dataset.phase !== "sealed") return;
        if (!motion()) return settle(tile);
        button.setAttribute("aria-disabled", "true");
        tile.dataset.stars = String(rewards[i].stars);
        tile.querySelector<HTMLElement>(".shrine-face")!.hidden = false;
        animate(tile);
      },
      { signal },
    );
  }
  function motionChanged() {
    if (motion()) return;
    // Keep sealed rewards interactive while completing the ones already opening.
    for (const tile of tiles) {
      if (tile.dataset.phase === "opening") settle(tile);
    }
  }
  window.addEventListener("gemora-home-motion", motionChanged, { signal });
  reducedMotion.addEventListener("change", motionChanged, { signal });
  update();
}
