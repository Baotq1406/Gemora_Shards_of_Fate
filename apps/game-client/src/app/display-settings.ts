import "./display-settings.css";
import { measureBrowserFps } from "./frame-rate";
import { svg } from "./icons";

export function settingsHeaderMarkup(titleId: string, action = "") {
  return `<header class="settings-panel-header">
    <span class="settings-panel-emblem">${svg("settings")}</span>
    <h2 id="${titleId}" tabindex="-1">Settings</h2>
    ${action}
  </header>`;
}

export function settingsSectionsMarkup(display: string, audio: string) {
  return `<div class="settings-panel-grid">
    <section class="settings-panel-section">
      <h3>${svg("sun")}Display</h3>
      ${display}
    </section>
    <section class="settings-panel-section">
      <h3>${svg("sound")}Audio</h3>
      ${audio}
    </section>
  </div>`;
}

const battleMotionKey = "gemora.battle.motion";
const showFpsKey = "gemora.battle.show-fps";
export const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
let battleMotion = true;
let showFps = false;

export function battleMotionEnabled(): boolean {
  try {
    return localStorage.getItem(battleMotionKey) !== "off";
  } catch {
    return battleMotion;
  }
}

export function setBattleMotion(enabled: boolean) {
  battleMotion = enabled;
  try {
    localStorage.setItem(battleMotionKey, enabled ? "on" : "off");
  } catch {
    // The preference still applies while navigating within this page.
  }
}

export function battleMotionMarkup(enabled: boolean, reduced: boolean) {
  return `<label class="display-setting"><span>Battle motion<small data-reduced-motion ${reduced ? "" : "hidden"}>Reduced motion is enabled on your device.</small></span><input type="checkbox" data-battle-motion ${enabled && !reduced ? "checked" : ""} ${reduced ? "disabled" : ""}></label>`;
}

export function syncBattleMotionSetting(
  host: HTMLElement,
  enabled: boolean,
  reduced: boolean,
) {
  const input = host.querySelector<HTMLInputElement>("[data-battle-motion]");
  if (!input) return;
  input.checked = enabled && !reduced;
  input.disabled = reduced;
  host.querySelector<HTMLElement>("[data-reduced-motion]")!.hidden = !reduced;
}

export function fpsMarkup(label: string, value: string) {
  return `<div class="display-setting"><span data-settings-fps-label>${label}</span><span class="display-fps" data-settings-fps>${value}</span></div>`;
}

export function showFpsEnabled(): boolean {
  try {
    return localStorage.getItem(showFpsKey) === "on";
  } catch {
    return showFps;
  }
}

export function setShowFps(enabled: boolean) {
  showFps = enabled;
  try {
    localStorage.setItem(showFpsKey, enabled ? "on" : "off");
  } catch {
    // Keep the preference in memory when storage is unavailable.
  }
}

export function showFpsMarkup() {
  return `<label class="display-setting"><span>Show FPS</span><input type="checkbox" data-show-fps ${showFpsEnabled() ? "checked" : ""}></label>`;
}

/** The lobby reads current browser cadence only while its Settings is visible. */
export function bindCurrentFps(output: HTMLElement, signal: AbortSignal) {
  let stop: (() => void) | undefined;
  function sync() {
    stop?.();
    stop = undefined;
    output.textContent = document.hidden ? "Paused" : "Measuring…";
    if (document.hidden) return;
    stop = measureBrowserFps(1000, (fps) => {
      output.textContent = `${fps} FPS`;
    });
  }
  document.addEventListener("visibilitychange", sync, { signal });
  signal.addEventListener("abort", () => stop?.(), { once: true });
  sync();
}
