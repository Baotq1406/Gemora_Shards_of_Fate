import "./pause-dialog.css";
import { settingsHeaderMarkup } from "../../app/display-settings";
import { svg } from "../../app/icons";

/** The screen owns suspension and navigation. This modal owns focus and the
 * menu's local pages, so Settings and leave confirmation keep the same pause. */
export function createPauseDialog(
  host: HTMLElement,
  signal: AbortSignal,
  actions: {
    resume: () => void;
    leave: (url: string) => void;
    mapUrl: string;
    settings: () => string;
    matchRules?: string;
    restart?: () => void;
  },
) {
  const dialog = document.createElement("dialog");
  dialog.className = "b-pause-dialog";
  dialog.setAttribute("aria-labelledby", "b-pause-title");
  host.append(dialog);
  let page: "menu" | "settings" | "leave" | "guide" | "restart" = "menu";
  let destination = actions.mapUrl;
  let returnFocus: HTMLElement | null = null;
  function render() {
    dialog.classList.toggle("settings-panel", page === "settings");
    dialog.classList.toggle("b-pause-dialog", page !== "settings");
    if (page === "settings") {
      dialog.innerHTML =
        settingsHeaderMarkup(
          "b-pause-title",
          `<button type="button" class="settings-panel-action" data-pause-action="menu">${svg("arrow")}Back</button>`,
        ) + actions.settings();
      dialog.querySelector<HTMLElement>("h2")!.focus();
      return;
    }
    const titles = {
      menu: "Paused",
      leave: "Return to map?",
      guide: "Match rules",
      restart: "Restart battle?",
    };
    dialog.innerHTML = `<h2 id="b-pause-title" tabindex="-1">${titles[page]}</h2>${
      page === "menu"
        ? `<div class="b-pause-actions"><button data-pause-action="resume" class="b-pause-primary">${svg("arrow")}Resume</button><button data-pause-action="settings">${svg("settings")}Settings</button>${actions.restart ? '<button data-pause-action="restart">Restart Battle</button>' : ""}<button data-pause-action="leave">${svg("map")}Back to Map</button></div>`
        : page === "guide"
          ? `<div class="b-match-rules">${actions.matchRules}</div><button data-pause-action="resume" class="b-pause-primary">Resume</button>`
          : page === "restart"
            ? '<p>Start this battle again from turn 1?</p><div class="b-pause-actions"><button data-pause-action="menu" class="b-pause-primary">Cancel</button><button data-pause-action="confirm-restart">Restart</button></div>'
            : '<p>Leave this battle and return to level selection? Your progress in this battle will be lost.</p><div class="b-pause-actions"><button data-pause-action="menu" class="b-pause-primary">Stay in Battle</button><button data-pause-action="confirm">Back to Map</button></div>'
    }`;
    dialog.querySelector<HTMLElement>("h2")!.focus();
  }
  function resume() {
    dialog.close();
    actions.resume();
    if (returnFocus?.isConnected && !returnFocus.matches(":disabled"))
      returnFocus.focus({ preventScroll: true });
  }
  dialog.addEventListener(
    "click",
    (event) => {
      const action = (event.target as Element).closest<HTMLElement>(
        "[data-pause-action]",
      )?.dataset.pauseAction;
      if (action === "resume") resume();
      else if (action === "confirm") actions.leave(destination);
      else if (action === "confirm-restart") actions.restart?.();
      else if (
        action === "settings" ||
        action === "menu" ||
        action === "leave" ||
        action === "restart"
      ) {
        if (action === "leave") destination = actions.mapUrl;
        page = action;
        render();
      }
    },
    { signal },
  );
  dialog.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      if (page === "menu" || page === "guide") resume();
      else {
        page = "menu";
        render();
      }
    },
    { signal },
  );
  signal.addEventListener("abort", () => dialog.remove(), { once: true });
  return {
    show(leaveUrl?: string, guide = false) {
      if (!dialog.open) {
        returnFocus =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        dialog.showModal();
      }
      destination = leaveUrl ?? actions.mapUrl;
      page = leaveUrl ? "leave" : guide ? "guide" : "menu";
      render();
    },
  };
}
