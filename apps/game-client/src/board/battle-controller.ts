import type { Frame } from "@gemora/game-core";

type Activity = "playback" | "switching" | "saving";

/**
 * One screen owns one input lock. Core has already computed the outcome before playback
 * starts. Skipping aborts presentation waits while retaining the lock until the caller
 * installs that outcome. Leaving the screen also invalidates late animation callbacks.
 */
export class BattleController {
  private active?: { phase: Activity; stop: AbortController };

  constructor(private readonly lifetime: AbortSignal) {
    lifetime.addEventListener("abort", () => this.active?.stop.abort(), {
      once: true,
    });
  }

  get busy() {
    return !!this.active || this.lifetime.aborted;
  }

  begin(phase: Activity): AbortSignal {
    if (this.busy)
      throw new Error("Battle activity already locked or disposed");
    this.active = { phase, stop: new AbortController() };
    return this.active.stop.signal;
  }

  finish(ticket: AbortSignal) {
    if (this.active?.stop.signal === ticket) this.active = undefined;
  }

  skipPlayback() {
    if (this.active?.phase === "playback") this.active.stop.abort();
  }

  /** Await each frame before starting the next. In particular, an action frame
   * may pay a pet only after all preceding clear and fall frames have finished. */
  async play(
    frames: readonly Frame[],
    present: (frame: Frame, ticket: AbortSignal) => Promise<void>,
    commit: () => void,
  ) {
    const ticket = this.begin("playback");
    try {
      for (const frame of frames) {
        if (ticket.aborted) break;
        await present(frame, ticket);
      }
      if (!this.lifetime.aborted) commit();
    } finally {
      this.finish(ticket);
    }
  }

  /** A skipped reward hold must release immediately, even between animation frames. */
  pause(ms: number): Promise<void> {
    const signal = this.active?.stop.signal;
    if (!signal || signal.aborted || ms <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = window.setTimeout(done, ms);
      function done() {
        window.clearTimeout(timer);
        signal?.removeEventListener("abort", done);
        resolve();
      }
      signal.addEventListener("abort", done, { once: true });
    });
  }
}
