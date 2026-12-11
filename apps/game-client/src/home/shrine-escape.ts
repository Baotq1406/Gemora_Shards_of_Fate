const holdDurationMs = 800;
type Input = string | number;

/** The shortcut uses the same Skip action as the panel it was started on. */
export function mountShrineEscape(
  overlay: HTMLElement,
  currentSkip: () => HTMLButtonElement | null,
  signal: AbortSignal,
) {
  const dialog = overlay.querySelector(".g-dialog")!;
  dialog.insertAdjacentHTML(
    "beforeend",
    `<button type="button" class="shrine-escape" aria-label="Hold to skip"
      aria-keyshortcuts="Escape" data-sfx-click="off" hidden>
      <b aria-hidden="true">Esc</b>
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <path class="shrine-escape-ring" pathLength="1"
          d="M22 2 H35 Q42 2 42 9 V35 Q42 42 35 42 H9 Q2 42 2 35 V9 Q2 2 9 2 Z"/>
      </svg>
    </button>`,
  );
  const button = dialog.querySelector<HTMLButtonElement>(".shrine-escape")!;
  const ring = button.querySelector<SVGPathElement>("path")!;
  const options = { signal };
  let hold: { input: Input; progress: Animation } | undefined;

  function cancel() {
    hold?.progress.cancel();
    hold = undefined;
  }
  function hide(focusAfterHide?: HTMLElement) {
    cancel();
    const focused = document.activeElement === button;
    button.hidden = true;
    if (focused) focusAfterHide?.focus();
  }
  function start(input: Input, skip: HTMLButtonElement) {
    button.hidden = false;
    if (hold) return;
    const progress = ring.animate(
      [{ strokeDashoffset: "1" }, { strokeDashoffset: "0" }],
      { duration: holdDurationMs, fill: "forwards" },
    );
    hold = { input, progress };
    progress.onfinish = () => {
      if (hold?.progress !== progress) return;
      cancel();
      // A natural finish or a manual Skip can replace the panel during the hold.
      if (currentSkip() === skip) skip.click();
    };
  }

  // Releasing a completed hold can dispatch a click on the backdrop after the
  // button disappears. Only a press that began outside may reveal it again.
  let pressedBackdrop = false;
  overlay.addEventListener(
    "pointerdown",
    (event) => {
      pressedBackdrop = event.target === overlay;
    },
    options,
  );
  overlay.addEventListener(
    "click",
    (event) => {
      if (
        event.target === overlay &&
        (pressedBackdrop || !event.detail) &&
        currentSkip()
      )
        button.hidden = false;
      pressedBackdrop = false;
    },
    options,
  );
  document.addEventListener(
    "keydown",
    (event) => {
      const focused = document.activeElement === button;
      if (
        event.key !== "Escape" &&
        !(focused && (event.key === " " || event.key === "Enter"))
      )
        return;
      const skip = currentSkip();
      if (!skip) return;
      event.preventDefault();
      if (!event.repeat) start(event.key, skip);
    },
    options,
  );
  document.addEventListener(
    "keyup",
    (event) => {
      if (hold?.input === event.key) cancel();
    },
    options,
  );
  button.addEventListener(
    "pointerdown",
    (event) => {
      const skip = currentSkip();
      if (skip && event.isPrimary && event.button === 0) {
        start(event.pointerId, skip);
      }
    },
    options,
  );
  function release(event: PointerEvent) {
    if (hold?.input === event.pointerId) cancel();
  }
  window.addEventListener("pointerup", release, options);
  window.addEventListener("pointercancel", release, options);
  button.addEventListener("pointerleave", release, options);
  window.addEventListener(
    "pointermove",
    (event) => {
      if (hold?.input !== event.pointerId) return;
      const { left, right, top, bottom } = button.getBoundingClientRect();
      if (
        event.clientX < left ||
        event.clientX > right ||
        event.clientY < top ||
        event.clientY > bottom
      ) {
        cancel();
      }
    },
    options,
  );
  button.addEventListener(
    "contextmenu",
    (event) => event.preventDefault(),
    options,
  );
  button.addEventListener(
    "blur",
    () => {
      if (hold?.input === " " || hold?.input === "Enter") cancel();
    },
    options,
  );
  window.addEventListener("blur", cancel, options);
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) cancel();
    },
    options,
  );
  signal.addEventListener("abort", cancel, { once: true });

  return hide;
}
