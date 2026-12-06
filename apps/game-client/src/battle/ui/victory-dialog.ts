import "./victory-dialog.css";
import { svg } from "../../app/icons";
import { tileArt } from "../rendering/board-renderer";
import type { VictoryStars, WoodsReceipt } from "@gemora/game-core/opening";
import { victoryRewards } from "../../campaign/campaign-rewards";

const starOutline =
  "M41 6Q44 1 47 6L57 26 80 30Q87 31 83 37L66 54 69 77Q70 84 64 81L44 70 24 81Q18 84 19 77L22 54 5 37Q1 31 8 30L31 26Z";

function victoryStar(earned: boolean): string {
  return `<svg class="b-victory-star${earned ? " earned" : ""}" viewBox="0 0 88 88" aria-hidden="true">
    <path class="b-star-base" d="${starOutline}" transform="translate(0 4)" />
    <path class="b-star-rim" d="${starOutline}" />
    <path class="b-star-rim-light" d="M7 34 32 29 44 7 55 28M46 67l19 11M64 52l16-17" />
    <path class="b-star-gem" d="M44 13 54 31 75 35 60 52 63 73 44 63 25 73 28 52 13 35 34 31Z" />
    <path class="b-star-facet-light" d="M44 13v31L34 31Z M13 35l31 9-16 8Z M54 31l21 4-31 9Z" />
    <path class="b-star-facet-dark" d="M44 44l16 8 3 21Z M44 44v19L25 73Z" />
    <path class="b-star-spark" d="M43 33q1 9 10 11-9 1-10 11-2-10-11-11 9-2 11-11Z" />
  </svg>`;
}

export function createVictoryDialog(host: HTMLElement, encounterTitle: string) {
  const dialog = document.createElement("dialog");
  dialog.className = "b-victory";
  dialog.setAttribute("aria-labelledby", "b-victory-title");
  dialog.innerHTML = `
    <div class="b-victory-banner">
      <div class="b-victory-crest" aria-hidden="true">
        <img src="${tileArt("prism")}" alt="" width="48" height="48">
      </div>
      <div class="b-victory-heading">
        ${svg("spark")}
        <h2 id="b-victory-title" tabindex="-1" autofocus>Victory</h2>
        ${svg("spark")}
      </div>
      <p class="b-victory-encounter"></p>
      <div class="b-victory-stars"></div>
    </div>
    <div class="b-victory-footer">
      <p class="b-victory-message" role="status"></p>
      <div class="b-victory-rewards"></div>
      <div class="b-victory-actions"></div>
    </div>`;
  const title = dialog.querySelector("h2")!;
  dialog.querySelector(".b-victory-encounter")!.textContent = encounterTitle;
  const stars = dialog.querySelector(".b-victory-stars")!;
  const message =
    dialog.querySelector<HTMLParagraphElement>(".b-victory-message")!;
  const actions = dialog.querySelector(".b-victory-actions")!;
  const prizes = dialog.querySelector(".b-victory-rewards")!;
  function setStars(starCount: VictoryStars) {
    stars.setAttribute("role", "img");
    stars.setAttribute("aria-label", `${starCount} out of 3 stars`);
    stars.innerHTML = Array.from({ length: 3 }, (_, index) =>
      victoryStar(index < starCount),
    ).join("");
  }
  // A completed battle stays behind the modal until the player navigates.
  dialog.addEventListener("cancel", (event) => event.preventDefault());
  host.append(dialog);

  return {
    show(starCount: VictoryStars, motion: boolean) {
      dialog.classList.toggle("b-victory-motion", motion);
      setStars(starCount);
      dialog.showModal();
    },
    saving() {
      if (actions.contains(document.activeElement)) title.focus();
      actions.replaceChildren();
      message.textContent = "Saving progress…";
    },
    failed(error: string, retrySave: () => void) {
      message.textContent = error;
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "b-victory-primary";
      retry.textContent = "Retry saving victory";
      retry.addEventListener("click", retrySave);
      actions.replaceChildren(retry);
      retry.focus();
    },
    ready(
      mapUrl: string,
      retryUrl: string,
      nextUrl?: string,
      reward?: WoodsReceipt,
      shrineUrl?: string,
      legacyMessage = "",
    ) {
      if (
        reward &&
        stars.getAttribute("aria-label") !== `${reward.stars} out of 3 stars`
      )
        setStars(reward.stars);
      prizes.innerHTML = reward ? victoryRewards(reward) : "";
      message.textContent = [
        reward?.leafwing ? "Leafwing joined your collection!" : legacyMessage,
        reward?.pending.length
          ? "Items saved. Make room in your Items bag, then collect them from the map."
          : "",
      ]
        .filter(Boolean)
        .join(" ");
      const link = (
        label: string,
        href: string,
        icon: string,
        primary = false,
      ) => {
        const anchor = document.createElement("a");
        anchor.innerHTML = icon;
        const caption = document.createElement("span");
        caption.textContent = label;
        anchor.append(caption);
        anchor.href = href;
        if (primary) anchor.className = "b-victory-primary";
        return anchor;
      };
      const retry = link(
        "Retry",
        retryUrl,
        '<span class="b-victory-replay" aria-hidden="true">↻</span>',
      );
      retry.addEventListener("click", (event) => {
        // The map's scroll position is in the hash, so following this URL
        // can be a same-document navigation instead of restarting the battle.
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
          return;
        event.preventDefault();
        location.reload();
      });
      actions.replaceChildren(
        link("Back to Map", mapUrl, svg("map"), !nextUrl),
        retry,
      );
      if (nextUrl) actions.append(link("Next", nextUrl, svg("arrow"), true));
      if (
        shrineUrl &&
        reward?.prizes.some(
          (item, index) =>
            item.kind === "ticket" && !reward.pending.includes(index),
        )
      )
        actions.append(link("Go to Shrine", shrineUrl, svg("spark"), true));
    },
  };
}
