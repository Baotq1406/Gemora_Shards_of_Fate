import { FrameRateSample, observeBrowserFrames } from "../../app/frame-rate";

type Renderer = "dom" | "pixi";

/** One successful match can contain several render bursts separated by waits.
 * A sample commits only after playback finishes on the same renderer. */
export class BoardFrameRate {
  private active?: { source: Renderer; sample: FrameRateSample };
  private stopDom?: () => void;
  last?: { source: Renderer; fps: number };

  start(source: Renderer) {
    this.active = { source, sample: new FrameRateSample() };
  }

  recordPixiFrame(time: number, continues: boolean) {
    if (this.active?.source !== "pixi") return;
    this.active.sample.add(time);
    if (!continues) this.endSegment();
  }

  endSegment() {
    this.active?.sample.endSegment();
  }

  async measureDomClear(present: () => Promise<void>) {
    if (this.active?.source !== "dom") return present();
    const { sample } = this.active;
    // The DOM board paints snapshots synchronously. Time browser frames
    // during the clear presentation, where new board snapshots are painted.
    const stop = observeBrowserFrames((time) => sample.add(time));
    this.stopDom = stop;
    try {
      await present();
    } finally {
      stop();
      this.stopDom = undefined;
      sample.endSegment();
    }
  }

  finish() {
    const fps = this.active?.sample.fps;
    if (this.active && fps !== undefined)
      this.last = { source: this.active.source, fps };
    this.cancel();
  }

  cancel() {
    this.stopDom?.();
    this.active = undefined;
  }

  reset() {
    this.cancel();
    this.last = undefined;
  }
}
