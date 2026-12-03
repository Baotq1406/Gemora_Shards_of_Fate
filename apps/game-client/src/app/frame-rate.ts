/** Counts only intervals within consecutive frames, excluding gaps between jobs. */
export class FrameRateSample {
  private previous?: number;
  private elapsed = 0;
  private intervals = 0;

  add(time: number) {
    if (this.previous !== undefined && time > this.previous) {
      this.elapsed += time - this.previous;
      this.intervals++;
    }
    this.previous = time;
  }

  endSegment() {
    this.previous = undefined;
  }

  get fps(): number | undefined {
    if (this.intervals >= 2)
      return Math.max(1, Math.round((1000 * this.intervals) / this.elapsed));
  }
}

/** Callers own the lifetime and decide when browser cadence is a useful estimate. */
export function observeBrowserFrames(sample: (time: number) => void) {
  function tick(time: number) {
    sample(time);
    frame = requestAnimationFrame(tick);
  }
  let frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

/** Report browser frame cadence in consecutive windows, including idle frames. */
export function measureBrowserFps(
  windowMs: number,
  report: (fps: number) => void,
) {
  let sample = new FrameRateSample();
  let start: number | undefined;
  return observeBrowserFrames((time) => {
    start ??= time;
    sample.add(time);
    if (time - start < windowMs || sample.fps === undefined) return;
    report(sample.fps);
    sample = new FrameRateSample();
    sample.add(time);
    start = time;
  });
}
