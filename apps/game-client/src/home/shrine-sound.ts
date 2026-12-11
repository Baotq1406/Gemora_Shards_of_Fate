import { playSfx, preloadSfx, type Sfx } from "../app/sfx";
import { duckShrineMusic } from "../app/music";

const duckDuration: Partial<Record<Sfx, number>> = {
  "summon/launch": 1100,
  "summon/reveal-3": 590,
  "summon/reveal-4": 880,
  "summon/reveal-5": 1360,
};

/** A panel change or Skip cancels every sound scheduled for that reveal. */
export function createShrineSound(signal: AbortSignal) {
  preloadSfx("summon");
  let sequence = new AbortController();
  let lifetime = AbortSignal.any([signal, sequence.signal]);

  function stop() {
    sequence.abort();
    sequence = new AbortController();
    lifetime = AbortSignal.any([signal, sequence.signal]);
  }

  function play(cue: Sfx, delay = 0, gain = 1) {
    const played = playSfx(cue, { signal: lifetime, delay, gain });
    const duration = duckDuration[cue];
    if (played && duration) duckShrineMusic(delay, duration, lifetime);
  }

  return { play, stop };
}
