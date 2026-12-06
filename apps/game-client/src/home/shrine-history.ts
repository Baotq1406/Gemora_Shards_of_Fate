import type { SummonHistory, SummonPull } from "../api/players";
import { petCatalog } from "@gemora/game-core/catalog";
import { errorMessage } from "../api/http";
import { escapeHtml } from "./home-services";

export const itemName = (code: string) =>
  code
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

export function rewardName(reward: SummonPull) {
  // Receipts can outlive a banner or a display catalog entry.
  return reward.species
    ? (petCatalog[reward.species]?.name ?? reward.species)
    : itemName(reward.itemCode ?? "Equipment");
}

const timestamp = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
});

/** Keep each page attached to its own panel so late responses cannot replace a newer view. */
export function mountSummonHistory(
  detail: HTMLElement,
  history: (after?: string) => Promise<SummonHistory>,
) {
  detail.insertAdjacentHTML(
    "beforeend",
    '<div data-batches></div><p role="status"></p><button data-more hidden>Load more</button><button data-action="back">Back to shrine</button>',
  );
  const list = detail.querySelector<HTMLElement>("[data-batches]")!;
  const status = detail.querySelector<HTMLElement>('[role="status"]')!;
  const more = detail.querySelector<HTMLButtonElement>("[data-more]")!;
  let cursor: string | undefined;
  async function load() {
    more.disabled = true;
    status.textContent = "Loading summons…";
    try {
      const page = await history(cursor);
      if (!list.isConnected) return;
      for (const batch of page.batches) {
        const rewards = batch.pulls
          .map((pull) => {
            const seals = pull.duplicate
              ? ` · +${pull.shardsGranted} Dragon Seals`
              : "";
            return `<li>${pull.stars}★ ${escapeHtml(rewardName(pull))}${seals}</li>`;
          })
          .join("");
        list.insertAdjacentHTML(
          "beforeend",
          `<details><summary>Summon x${batch.pulls.length} · ${timestamp.format(new Date(batch.createdAt))}</summary><ol>${rewards}</ol></details>`,
        );
      }
      cursor = page.nextCursor ?? undefined;
      status.textContent = list.childElementCount ? "" : "No summons yet.";
      more.hidden = !cursor;
      more.textContent = "Load more";
    } catch (error) {
      status.textContent = errorMessage(error);
      more.hidden = false;
      more.textContent = "Retry";
    } finally {
      more.disabled = false;
    }
  }
  more.addEventListener("click", () => void load());
  void load();
}
