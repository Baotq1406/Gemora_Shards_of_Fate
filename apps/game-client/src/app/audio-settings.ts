import {
  setSfxEnabled,
  setSfxVolume,
  sfxEnabled,
  sfxSettingsChanged,
  sfxVolume,
} from "./sfx";
import {
  musicEnabled,
  musicSettingsChanged,
  musicTracks,
  musicVolume,
  setMusicSettings,
} from "./music";

function volumeMarkup(label: string, channel: "sfx" | "music", level: number) {
  const percent = Math.round(level * 100);
  return `<label class="display-setting settings-volume">
    <span>${label}</span>
    <span class="settings-volume-level" aria-hidden="true">${percent}%</span>
    <input type="range" min="0" max="100" value="${percent}" style="--settings-volume: ${percent}%" data-${channel}-volume>
  </label>`;
}

export function audioSettingsMarkup() {
  return `<div class="settings-audio-channel">
      <label class="display-setting"><span>Sound effects</span><input type="checkbox" data-sfx-enabled ${sfxEnabled() ? "checked" : ""}></label>
      ${volumeMarkup("SFX volume", "sfx", sfxVolume())}
    </div>
    <div class="settings-audio-channel">
      <label class="display-setting"><span>Music</span><input type="checkbox" data-music-enabled ${musicEnabled() ? "checked" : ""}></label>
      ${volumeMarkup("Music volume", "music", musicVolume())}
    </div>`;
}

export function musicCreditsMarkup() {
  return `<details class="settings-credits"><summary>Music credits</summary><ul>${Object.values(
    musicTracks,
  )
    .map(
      ({ title, artist, source }) =>
        `<li><a href="${source}" target="_blank" rel="noopener noreferrer">${title}</a> · ${artist}</li>`,
    )
    .join(
      "",
    )}</ul><a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener noreferrer">CC0 1.0</a></details>`;
}

function syncVolume(
  host: HTMLElement,
  channel: "sfx" | "music",
  level: number,
) {
  const slider = host.querySelector<HTMLInputElement>(
    `[data-${channel}-volume]`,
  );
  if (!slider) return;
  const percent = Math.round(level * 100);
  slider.value = String(percent);
  slider.style.setProperty("--settings-volume", `${percent}%`);
  slider
    .closest(".settings-volume")!
    .querySelector(".settings-volume-level")!.textContent = `${percent}%`;
}

/** Delegation also covers settings panels that are inserted lazily. */
export function bindAudioSettings(host: HTMLElement, signal: AbortSignal) {
  const sync = () => {
    const enabled = host.querySelector<HTMLInputElement>("[data-sfx-enabled]");
    if (enabled) enabled.checked = sfxEnabled();
    syncVolume(host, "sfx", sfxVolume());
    const music = host.querySelector<HTMLInputElement>("[data-music-enabled]");
    if (music) music.checked = musicEnabled();
    syncVolume(host, "music", musicVolume());
  };
  host.addEventListener(
    "input",
    (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement)) return;
      if (input.matches("[data-sfx-enabled]")) setSfxEnabled(input.checked);
      if (input.matches("[data-sfx-volume]"))
        setSfxVolume(input.valueAsNumber / 100);
      if (input.matches("[data-music-enabled]"))
        setMusicSettings({ enabled: input.checked });
      if (input.matches("[data-music-volume]"))
        setMusicSettings({ volume: input.valueAsNumber / 100 });
    },
    { signal },
  );
  window.addEventListener(sfxSettingsChanged, sync, { signal });
  window.addEventListener(musicSettingsChanged, sync, { signal });
  sync();
}
