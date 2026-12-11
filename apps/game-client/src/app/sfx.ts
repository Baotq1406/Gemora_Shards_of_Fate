import { unlockGameAudio } from "./audio-context";

const clips = {
  ui: ["tap", "back", "confirm", "page", "blocked"],
  board: [
    "swap",
    "invalid",
    "match",
    "cascade",
    "chain",
    "double",
    "burst",
    "prism",
    "land",
  ],
  battle: [
    "switch",
    "hit",
    "critical",
    "dodge",
    "guard",
    "block",
    "break",
    "heal",
    "mana",
    "rage",
    "warning",
  ],
  skills: ["charge", "fire", "frost", "water", "leaf", "light", "dark"],
  summon: [
    "awaken",
    "orbit",
    "launch",
    "portal",
    "lift",
    "gallery",
    "ledger",
    "egg",
    "chest",
    "reveal-3",
    "reveal-4",
    "reveal-5",
  ],
  rewards: ["claim", "gold", "equip", "forge", "victory", "defeat"],
} as const;

type Group = keyof typeof clips;
export type Sfx = {
  [G in Group]: `${G}/${(typeof clips)[G][number]}`;
}[Group];

const settingsKey = "gemora.sfx";
export const sfxSettingsChanged = "gemora-sfx-settings";
const settings = { enabled: true, volume: 0.7 };
try {
  const saved = JSON.parse(localStorage.getItem(settingsKey) ?? "null");
  if (typeof saved?.enabled === "boolean") settings.enabled = saved.enabled;
  else settings.enabled = localStorage.getItem("gemora.shrine.sound") !== "off";
  if (typeof saved?.volume === "number" && Number.isFinite(saved.volume))
    settings.volume = Math.max(0, Math.min(1, saved.volume));
} catch {
  // Settings remain usable in memory with storage disabled.
}

export const sfxEnabled = () => settings.enabled;
export const sfxVolume = () => settings.volume;

let context: AudioContext | undefined;
let output: GainNode | undefined;
const assets = new Map<Sfx, Promise<ArrayBuffer>>();
const pending = new Set<Sfx>();
const buffers = new Map<Sfx, AudioBuffer>();
const voices = new Set<{ stop: () => void }>();
let buttonClick: { stop: () => void } | undefined;

// Decode the small UI cue while the page loads, before a gesture unlocks playback.
let buttonDecoder: OfflineAudioContext | undefined;
try {
  buttonDecoder = new OfflineAudioContext(1, 1, 44_100);
} catch {
  // Fall back to the playback context once it is unlocked.
}

/** Pause and reset clear scene cues while preserving feedback from the button. */
export function stopSfx() {
  for (const voice of voices) voice.stop();
}

function stopAllSfx() {
  stopSfx();
  buttonClick?.stop();
}

function updateSettings() {
  if (output) output.gain.value = settings.enabled ? settings.volume : 0;
  if (!settings.enabled || !settings.volume) stopAllSfx();
  try {
    localStorage.setItem(settingsKey, JSON.stringify(settings));
  } catch {
    // The in-memory value applies for this page.
  }
  window.dispatchEvent(new Event(sfxSettingsChanged));
}

export function setSfxEnabled(enabled: boolean) {
  settings.enabled = enabled;
  updateSettings();
}

export function setSfxVolume(volume: number) {
  settings.volume = volume;
  updateSettings();
}

function load(cue: Sfx) {
  if (!assets.has(cue)) {
    assets.set(
      cue,
      fetch(`${import.meta.env.BASE_URL}audio/sfx/${cue}.wav`).then(
        (response) => {
          if (!response.ok) throw new Error(`Missing SFX: ${cue}`);
          return response.arrayBuffer();
        },
      ),
    );
    void assets.get(cue)!.catch(() => assets.delete(cue));
  }
}

function decode() {
  for (const [cue, file] of assets) {
    const audio = cue === "ui/tap" ? (buttonDecoder ?? context) : context;
    if (!audio || pending.has(cue)) continue;
    pending.add(cue);
    void file
      .then((data) => audio.decodeAudioData(data))
      .then((buffer) => buffers.set(cue, buffer))
      .catch(() => {})
      .finally(() => {
        pending.delete(cue);
        if (assets.get(cue) === file) assets.delete(cue);
      });
  }
}

export function preloadSfx(...entries: (Group | Sfx)[]) {
  if (!window.AudioContext) return;
  for (const entry of entries) {
    const cues =
      entry in clips
        ? clips[entry as Group].map((name) => `${entry}/${name}` as Sfx)
        : [entry as Sfx];
    for (const cue of cues) {
      if (!buffers.has(cue) && !pending.has(cue)) load(cue);
    }
  }
  decode();
}

function unlock(event: Event) {
  if (!event.isTrusted || !settings.enabled || !window.AudioContext) return;
  try {
    if (!context) {
      context = unlockGameAudio();
      if (!context) return;
      output = context.createGain();
      output.gain.value = settings.volume;
      output.connect(context.destination);
    }
    if (context.state !== "running") void context.resume().catch(() => {});
    decode();
  } catch {
    // Audio availability never gates gameplay.
  }
}

for (const event of [
  "pointerdown",
  "pointerup",
  "touchend",
  "keydown",
  "click",
])
  window.addEventListener(event, unlock, { capture: true, passive: true });

// Capture covers dynamically mounted buttons, including dialogs that stop bubbling.
window.addEventListener(
  "click",
  (event) => {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    const button = event.target.closest(
      'button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"]',
    );
    if (
      !button ||
      button.matches(":disabled") ||
      button.closest('[aria-disabled="true"], [inert], [data-sfx-click="off"]')
    )
      return;
    playSfx("ui/tap");
  },
  { capture: true, passive: true },
);
preloadSfx("ui/tap");

document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopAllSfx();
});
window.addEventListener("pagehide", stopAllSfx);

/** A cue missing its slot is dropped. Late fetches and decodes warm the cache. */
export function playSfx(
  cue: Sfx,
  {
    signal,
    gain = 1,
    delay = 0,
  }: { signal?: AbortSignal; gain?: number; delay?: number } = {},
) {
  if (
    !settings.enabled ||
    !settings.volume ||
    document.hidden ||
    signal?.aborted
  )
    return;
  const buffer = buffers.get(cue);
  if (!buffer) {
    if (window.AudioContext && !pending.has(cue)) load(cue);
    decode();
    return;
  }
  const isButtonClick = cue === "ui/tap";
  if (!context || !output || (!isButtonClick && context.state !== "running"))
    return;
  // A click has its own voice so rapid input cannot cut off a scene cue.
  // Immediate scene cues take priority when a result follows a click right away.
  if (isButtonClick || delay === 0) buttonClick?.stop();
  if (!isButtonClick && voices.size >= 6) voices.values().next().value?.stop();
  const source = context.createBufferSource();
  const level = context.createGain();
  source.buffer = buffer;
  level.gain.value = gain;
  source.connect(level).connect(output);
  const voice = { stop };
  function release() {
    source.onended = null;
    signal?.removeEventListener("abort", stop);
    voices.delete(voice);
    if (buttonClick === voice) buttonClick = undefined;
    source.disconnect();
    level.disconnect();
  }
  function stop() {
    source.stop();
    release();
  }
  if (isButtonClick) buttonClick = voice;
  else voices.add(voice);
  source.onended = release;
  signal?.addEventListener("abort", stop, { once: true });
  source.start(context.currentTime + delay / 1000);
  return true;
}
