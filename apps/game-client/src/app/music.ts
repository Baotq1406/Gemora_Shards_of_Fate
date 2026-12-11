import { unlockGameAudio } from "./audio-context";
import { sfxEnabled, sfxSettingsChanged, sfxVolume } from "./sfx";

export const musicTracks = {
  island: {
    file: "gem-island.mp3",
    gain: 0.29,
    title: "Town Theme RPG",
    artist: "cynicmusic",
    source: "https://opengameart.org/content/town-theme-rpg",
  },
  shrine: {
    file: "prism-shrine.ogg",
    gain: 0.58,
    title: "Observing the Star",
    artist: "yd",
    source: "https://opengameart.org/content/another-space-background-track",
  },
  battle: {
    file: "fairy-battles.ogg",
    gain: 0.18,
    title: "Fairy Battles",
    artist: "MintoDog",
    source: "https://opengameart.org/content/fairy-battles",
  },
} as const;

type MusicScene = keyof typeof musicTracks;
type Track = {
  media: HTMLAudioElement;
  gain: AudioParam;
  starting?: Promise<void>;
  pauseTimer?: number;
};

const fadeMs = 600;
const duckGain = 10 ** (-5 / 20);
const tracks = new Map<MusicScene, Track>();
let baseScene: Exclude<MusicScene, "shrine"> | undefined;
let shrine: AbortSignal | undefined;
let context: AudioContext | undefined;
let musicOutput: GainNode | undefined;
let active: Track | undefined;
const duckRequests = new Set<() => void>();
let duckCount = 0;
export const musicSettingsChanged = "gemora-music-settings";
const settingsKey = "gemora.music";
const settings = { enabled: true, volume: 0.45 };
try {
  const saved = JSON.parse(localStorage.getItem(settingsKey) ?? "null");
  if (typeof saved?.enabled === "boolean") settings.enabled = saved.enabled;
  if (typeof saved?.volume === "number" && Number.isFinite(saved.volume))
    settings.volume = Math.max(0, Math.min(1, saved.volume));
} catch {
  // Settings remain usable in memory.
}

export const musicEnabled = () => settings.enabled;
export const musicVolume = () => settings.volume;
const selected = () => (shrine ? "shrine" : baseScene);
const canPlay = () =>
  settings.enabled && settings.volume > 0 && !document.hidden;

function ramp(gain: AudioParam, level: number, ms: number) {
  if (!context) return;
  const now = context.currentTime;
  if (typeof gain.cancelAndHoldAtTime === "function")
    gain.cancelAndHoldAtTime(now);
  else {
    const levelNow = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(levelNow, now);
  }
  gain.linearRampToValueAtTime(level, now + ms / 1000);
}

function syncVolume(ms = 100) {
  if (!musicOutput) return;
  const duck = selected() === "shrine" && duckCount > 0;
  ramp(
    musicOutput.gain,
    settings.enabled ? settings.volume * (duck ? duckGain : 1) : 0,
    ms,
  );
}

function pause(track: Track) {
  window.clearTimeout(track.pauseTimer);
  track.pauseTimer = undefined;
  track.media.pause();
  if (context) {
    track.gain.cancelScheduledValues(context.currentTime);
    track.gain.setValueAtTime(0, context.currentTime);
  }
}

function pauseAll() {
  for (const track of tracks.values()) pause(track);
  active = undefined;
}

function fadeOut(track: Track) {
  window.clearTimeout(track.pauseTimer);
  ramp(track.gain, 0, fadeMs);
  track.pauseTimer = window.setTimeout(() => pause(track), fadeMs);
}

function getTrack(scene: MusicScene) {
  const existing = tracks.get(scene);
  if (existing) return existing;
  if (!context || !musicOutput) return;
  const media = new Audio();
  media.loop = true;
  media.preload = "none";
  media.src = `${import.meta.env.BASE_URL}audio/music/${musicTracks[scene].file}`;
  const gain = context.createGain();
  gain.gain.value = 0;
  context.createMediaElementSource(media).connect(gain).connect(musicOutput);
  const track: Track = { media, gain: gain.gain };
  tracks.set(scene, track);
  return track;
}

function activate(scene: MusicScene, track: Track) {
  if (scene !== selected() || !canPlay()) {
    pause(track);
    return;
  }
  if (active === track) return;
  if (active) fadeOut(active);
  window.clearTimeout(track.pauseTimer);
  track.pauseTimer = undefined;
  active = track;
  ramp(track.gain, musicTracks[scene].gain, fadeMs);
}

function syncMusic() {
  syncVolume();
  if (!canPlay()) return pauseAll();
  const scene = selected();
  if (!scene) {
    if (active) fadeOut(active);
    active = undefined;
    return;
  }
  const track = getTrack(scene);
  if (!track || track.starting) return;
  if (!track.media.paused) return activate(scene, track);
  // Keep the outgoing track audible until the incoming stream actually starts.
  let interrupted = false;
  track.starting = track.media
    .play()
    .then(() => activate(scene, track))
    .catch((error: unknown) => {
      interrupted =
        error instanceof DOMException && error.name === "AbortError";
    })
    .finally(() => {
      track.starting = undefined;
      if (interrupted && selected() === scene && canPlay()) syncMusic();
    });
}

function beginMusic(event: Event) {
  if (event.isTrusted) prepareMusic();
}

function prepareMusic() {
  if (!selected() || !canPlay()) return;
  context = unlockGameAudio();
  if (!context) return;
  if (!musicOutput) {
    musicOutput = context.createGain();
    musicOutput.connect(context.destination);
    musicOutput.gain.value = settings.volume;
  }
  syncMusic();
}

for (const event of ["pointerup", "touchend", "keydown", "click"])
  window.addEventListener(event, beginMusic, { capture: true, passive: true });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) clearDucks();
  syncMusic();
});
window.addEventListener("pagehide", () => {
  clearDucks();
  pauseAll();
});
window.addEventListener("pageshow", syncMusic);

export function setMusicScene(scene: typeof baseScene) {
  if (baseScene === scene) return;
  baseScene = scene;
  syncMusic();
}

/** The dialog owns the override, including its history, results, and Replay. */
export function mountShrineMusic(signal: AbortSignal) {
  shrine = signal;
  syncMusic();
  signal.addEventListener(
    "abort",
    () => {
      if (shrine !== signal) return;
      shrine = undefined;
      syncMusic();
    },
    { once: true },
  );
}

function clearDucks() {
  for (const finish of duckRequests) finish();
}

export function duckShrineMusic(
  delay: number,
  duration: number,
  signal: AbortSignal,
) {
  if (signal.aborted) return;
  let end: number | undefined;
  let ducking = false;
  const start = window.setTimeout(
    () => {
      if (
        selected() !== "shrine" ||
        !sfxEnabled() ||
        !sfxVolume() ||
        document.hidden
      )
        return finish();
      ducking = true;
      duckCount++;
      syncVolume(80);
      end = window.setTimeout(finish, duration);
    },
    Math.max(0, delay - 80),
  );
  function finish() {
    window.clearTimeout(start);
    window.clearTimeout(end);
    signal.removeEventListener("abort", finish);
    duckRequests.delete(finish);
    if (ducking) {
      duckCount--;
      syncVolume(340);
    }
  }
  duckRequests.add(finish);
  signal.addEventListener("abort", finish, { once: true });
}

window.addEventListener(sfxSettingsChanged, () => {
  if (!sfxEnabled() || !sfxVolume()) clearDucks();
});

export function setMusicSettings(update: Partial<typeof settings>) {
  Object.assign(settings, update);
  try {
    localStorage.setItem(settingsKey, JSON.stringify(settings));
  } catch {
    // Settings remain usable in memory.
  }
  if (!context && navigator.userActivation?.isActive) prepareMusic();
  else syncMusic();
  window.dispatchEvent(new Event(musicSettingsChanged));
}
