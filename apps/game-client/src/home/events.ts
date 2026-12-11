import type { Economy } from "../api/players";
import { svg, type SymbolName } from "../app/icons";
import { homeMotionEnabled } from "./home-animation";
import { mountCheckIn } from "./check-in";
import type { RewardWallet } from "./reward-wallet";
import { escapeHtml, type OpenHomeDialog } from "./home-services";
import "./events.css";

interface HomeEvent {
  id: string;
  title: string;
  icon: SymbolName;
  hasReward: () => boolean;
  mount: (container: HTMLElement, signal: AbortSignal) => () => void;
}

// The ornamental heading retains the dialog's existing accessible name.
function EventHeader() {
  return `<header class="event-masthead"><h2 id="g-dialog-title" lang="en"><i aria-hidden="true"></i>Events<i aria-hidden="true"></i></h2></header>`;
}

function EventSidebar(events: HomeEvent[]) {
  return `<aside class="home-events-sidebar"><p class="home-events-label">Featured events</p>
    <nav class="home-events-list" aria-label="Choose an event">${events
      .map(
        (event) =>
          `<button type="button" class="home-event-choice" data-event="${event.id}" aria-controls="home-event-content" aria-pressed="false">
        <span class="event-emblem">${svg(event.icon)}</span><strong>${escapeHtml(event.title)}</strong>
        <span class="home-event-badge" aria-label="Reward available" hidden></span></button>`,
      )
      .join("")}</nav>
    <div class="event-sidebar-art" aria-hidden="true"><img src="/art/companions/animated/leaf-still-v1.webp" alt="" /></div>
  </aside>`;
}

export function showEvents(
  open: OpenHomeDialog,
  getEconomy: () => Economy | undefined,
  wallet: RewardWallet,
  timeUntilReset: () => number,
  claim?: (date: string) => Promise<void>,
  demoCheckIn = false,
) {
  // Register active events here. Each mount owns only its content and returns
  // a refresh callback; DOM listeners are released when that panel is removed.
  const events: HomeEvent[] = [
    {
      id: "check-in",
      title: "7-Day Check-in",
      icon: "gem",
      hasReward: () => !!getEconomy()?.checkIn?.canClaim,
      mount: (container, signal) =>
        mountCheckIn(
          container,
          getEconomy,
          wallet,
          timeUntilReset,
          signal,
          claim,
          demoCheckIn,
        ),
    },
  ];
  open(
    `${EventHeader()}
    <div class="home-events" lang="en">
      ${EventSidebar(events)}
      <section class="home-event-detail" id="home-event-content" aria-labelledby="home-event-title"><header><h3 id="home-event-title"></h3></header><div class="home-event-content"></div></section>
    </div>`,
    (overlay, _close, signal) => {
      overlay.classList.toggle("event-motion", homeMotionEnabled());
      overlay.insertAdjacentHTML("afterbegin", wallet.markup());
      const shell = overlay.querySelector<HTMLElement>(".home-events")!;
      const content = shell.querySelector<HTMLElement>(".home-event-content")!;
      const choices = [
        ...shell.querySelectorAll<HTMLButtonElement>("[data-event]"),
      ];
      let selected: HomeEvent | undefined;
      let refreshContent: (() => void) | undefined;
      function refreshBadges() {
        for (const button of choices) {
          button.querySelector<HTMLElement>(".home-event-badge")!.hidden =
            !events
              .find((event) => event.id === button.dataset.event)!
              .hasReward();
        }
      }
      function select(event: HomeEvent) {
        if (selected === event) return;
        selected = event;
        for (const button of choices) {
          button.setAttribute(
            "aria-pressed",
            String(button.dataset.event === event.id),
          );
        }
        shell.querySelector("#home-event-title")!.textContent = event.title;
        refreshContent = event.mount(content, signal);
        shell.querySelector(".home-event-detail")!.scrollTop = 0;
      }
      choices.forEach((button) =>
        button.addEventListener("click", () => {
          const event = events.find(
            (event) => event.id === button.dataset.event,
          );
          if (event && selected !== event) select(event);
        }),
      );
      shell.addEventListener("economy-updated", () => {
        refreshBadges();
        refreshContent?.();
      });
      select(events[0]);
      refreshBadges();
    },
  );
}
