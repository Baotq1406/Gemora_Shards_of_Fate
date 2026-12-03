/** Capture on the stationary nav so crossing the board cannot start a tile drag. */
export function bindPetWheel(
  nav: HTMLElement,
  signal: AbortSignal,
): () => void {
  let pointer: number | null = null;
  let timer: number | undefined;
  const opts = { signal };
  const wheel = () => nav.querySelector<HTMLButtonElement>(".b-switch-wheel");
  const at = (e: PointerEvent) => {
    const pet = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLButtonElement>("[data-reserve]:enabled");
    return pet && nav.contains(pet) && nav.classList.contains("wheel-open")
      ? pet
      : null;
  };
  function close() {
    window.clearTimeout(timer);
    if (pointer !== null && nav.hasPointerCapture(pointer))
      nav.releasePointerCapture(pointer);
    pointer = null;
    nav.classList.remove("wheel-open");
    nav.querySelector(".is-aimed")?.classList.remove("is-aimed");
    if (!nav.classList.contains("needs-pet"))
      wheel()?.setAttribute("aria-expanded", "false");
  }
  function open() {
    nav.classList.add("wheel-open");
    wheel()?.setAttribute("aria-expanded", "true");
  }
  nav.addEventListener(
    "pointerdown",
    (e) => {
      const button = wheel();
      if (
        !button ||
        button.disabled ||
        !button.contains(e.target as Node) ||
        !e.isPrimary ||
        e.button !== 0
      )
        return;
      e.preventDefault();
      pointer = e.pointerId;
      nav.setPointerCapture(pointer);
      timer = window.setTimeout(() => {
        if (button.isConnected && !button.disabled) open();
      }, 250);
    },
    opts,
  );
  nav.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerId !== pointer) return;
      nav.querySelector(".is-aimed")?.classList.remove("is-aimed");
      at(e)?.classList.add("is-aimed");
    },
    opts,
  );
  nav.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerId !== pointer) return;
      const pet = at(e);
      close();
      pet?.click();
    },
    opts,
  );
  for (const type of ["pointercancel", "lostpointercapture"] as const)
    nav.addEventListener(
      type,
      (e) => {
        if (e.pointerId === pointer) close();
      },
      opts,
    );
  nav.addEventListener(
    "contextmenu",
    (e) => {
      if (pointer !== null) e.preventDefault();
    },
    opts,
  );
  nav.addEventListener(
    "click",
    (e) => {
      if (e.detail === 0 && wheel()?.contains(e.target as Node)) {
        open();
        nav.querySelector<HTMLButtonElement>('[data-reserve="0"]')?.focus();
      }
    },
    opts,
  );
  nav.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && nav.classList.contains("wheel-open")) {
        e.preventDefault();
        close();
        wheel()?.focus();
      }
    },
    opts,
  );
  nav.addEventListener(
    "focusout",
    (e) => {
      if (!nav.contains(e.relatedTarget as Node)) close();
    },
    opts,
  );
  window.addEventListener("blur", close, opts);
  signal.addEventListener("abort", close, { once: true });
  return close;
}
