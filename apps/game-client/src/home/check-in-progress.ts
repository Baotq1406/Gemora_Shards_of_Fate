import type { Economy } from "../api/players";
import { svg } from "../app/icons";
import { checkInRewards } from "@gemora/game-core/economy";

/** Only the clock text ticks. A server snapshot owns the milestones and eligibility. */
export function CheckInProgress(
  root: HTMLElement,
  timeUntilReset: () => number,
) {
  const total = checkInRewards.length;
  root.innerHTML = `<div class="check-in-progress-title"><strong>Check-in progress</strong><b data-count></b></div>
    <div class="check-in-track" role="progressbar" aria-label="Days collected" aria-valuemin="0" aria-valuemax="${total}">
      <span class="check-in-fill"></span>${checkInRewards.map(() => "<i></i>").join("")}
    </div>
    <div class="check-in-clock" hidden>${svg("moon")}<span></span><time role="timer" aria-live="off"></time></div>`;
  const track = root.querySelector<HTMLElement>(".check-in-track")!;
  const count = root.querySelector<HTMLElement>("[data-count]")!;
  const clock = root.querySelector<HTMLElement>(".check-in-clock")!;
  const time = clock.querySelector("time")!;
  let timeout: number | undefined;
  function tick() {
    if (!root.isConnected) return;
    const ms = timeUntilReset();
    if (!Number.isFinite(ms)) {
      clock.hidden = true;
      return;
    }
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    time.textContent = [
      Math.floor(seconds / 3600),
      Math.floor(seconds / 60) % 60,
      seconds % 60,
    ]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
    // On detach the pending tick exits. At zero the lobby owns the reset/refetch.
    if (seconds)
      timeout = window.setTimeout(tick, ms - (seconds - 1) * 1000 + 5);
  }
  return (event?: Economy["checkIn"]) => {
    window.clearTimeout(timeout);
    const days = event?.claimedDays ?? 0;
    count.textContent = `${days} / ${total}`;
    track.setAttribute("aria-valuenow", String(days));
    track.style.setProperty("--progress", String(days / total));
    track
      .querySelectorAll("i")
      .forEach((mark, i) => mark.classList.toggle("filled", i < days));
    clock.hidden = !event;
    if (event) {
      clock.querySelector("span")!.textContent =
        days === total
          ? "New cycle in"
          : event.canClaim
            ? "Daily reset in"
            : "Next reward in";
      tick();
    }
  };
}
