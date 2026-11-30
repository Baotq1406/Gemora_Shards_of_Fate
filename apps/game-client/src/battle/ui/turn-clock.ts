/** A turn consumes time only while the player can make a move. */
export function createTurnClock(
  clock: HTMLElement,
  seconds: number | null,
  onExpire: () => void,
  signal: AbortSignal,
) {
  const value = clock.querySelector("b")!;
  let turn = -1;
  let remaining = 0;
  let deadline: number | null = null;
  let timer: number | undefined;

  function update() {
    window.clearTimeout(timer);
    if (deadline !== null) remaining = Math.max(0, deadline - Date.now());
    const left = Math.ceil(remaining / 1000);
    value.textContent = seconds === null ? "∞" : `${left}s`;
    clock.classList.toggle("is-urgent", seconds !== null && left <= 10);
    if (deadline === null) return false;
    if (!remaining) {
      deadline = null;
      onExpire();
      return true;
    }
    timer = window.setTimeout(update, remaining % 1000 || 1000);
    return false;
  }

  function sync(currentTurn: number, ready: boolean) {
    if (currentTurn !== turn) {
      turn = currentTurn;
      remaining = (seconds ?? 0) * 1000;
      deadline = null;
    }
    if (!ready && deadline !== null) {
      remaining = Math.max(0, deadline - Date.now());
      deadline = null;
    } else if (ready && seconds !== null && deadline === null) {
      deadline = Date.now() + remaining;
    }
    update();
  }
  signal.addEventListener("abort", () => window.clearTimeout(timer), {
    once: true,
  });
  return {
    sync,
    reset: () => {
      turn = -1;
    },
    expireIfDue: () => deadline !== null && Date.now() >= deadline && update(),
  };
}
