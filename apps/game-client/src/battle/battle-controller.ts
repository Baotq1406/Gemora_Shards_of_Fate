import type { Frame } from "@gemora/game-core";

type Activity = "playback" | "switching" | "saving";

/**
 * One screen owns one input lock. Core has already computed the outcome before playback
 * starts. Skipping aborts presentation waits while retaining the lock until the caller
 * installs that outcome. Leaving the screen also invalidates late animation callbacks.
 */
export class BattleController {
  private active?: { phase: Activity; stop: AbortController };
  private pauseRequested = false;
  private releasePause?: () => void;
  private pauseWait?: Promise<void>;

  constructor(
    private readonly lifetime: AbortSignal,
    private readonly suspension?: { allowed: () => boolean; show: () => void },
  ) {
    lifetime.addEventListener(
      "abort",
      () => {
        this.active?.stop.abort();
        this.resume();
      },
      {
        once: true,
      },
    );
  }

  get busy() {
    return !!this.active || this.pauseRequested || this.lifetime.aborted;
  }

  get paused() {
    return !!this.pauseWait;
  }

  get pausing() {
    return this.pauseRequested && !this.paused;
  }

  requestPause() {
    if (!this.suspension || this.lifetime.aborted) return;
    this.pauseRequested = true;
    if (!this.active) void this.checkpoint();
  }

  resume() {
    this.pauseRequested = false;
    this.releasePause?.();
    this.releasePause = undefined;
    this.pauseWait = undefined;
  }

  /** Suspend only between complete presentation steps. Never abort a frame to
   * pause it: core already computed the outcome and it must be committed once.
   * Terminal frames take priority so victory saving cannot wait behind a menu. */
  async checkpoint() {
    if (!this.pauseRequested || this.lifetime.aborted) return;
    if (!this.suspension?.allowed()) {
      this.resume();
      return;
    }
    if (!this.pauseWait) {
      this.pauseWait = new Promise<void>((resolve) => {
        this.releasePause = resolve;
      });
      this.suspension.show();
    }
    await this.pauseWait;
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
        if (this.pauseRequested) await this.checkpoint();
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
