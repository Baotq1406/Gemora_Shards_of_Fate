import { petCatalog } from "@gemora/game-core/catalog";
import { errorMessage } from "../api/http";
import { eggItemCode } from "@gemora/game-core/economy";
import { players, type Economy, type PlayerMail } from "../api/players";

export type OpenHomeDialog = (
  content: string,
  bind?: (
    overlay: HTMLDivElement,
    close: () => void,
    signal: AbortSignal,
  ) => void,
) => void;

export const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ]!,
  );

const currencyNames = { GOLD: "Gold" };
export function eggQuantity(economy: Economy) {
  return (
    economy.inventory.find((stack) => stack.itemCode === eggItemCode)
      ?.quantity ?? 0
  );
}
const formatDate = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

function mailCard(mail: PlayerMail): string {
  const expired =
    mail.expiresAt !== null && Date.parse(mail.expiresAt) <= Date.now();
  const state = mail.claimedAt ? "Claimed" : expired ? "Expired" : "";
  const attachments = mail.attachments
    .map((gift) => {
      const name = gift.currencyCode
        ? currencyNames[gift.currencyCode]
        : gift.species
          ? (petCatalog[gift.species]?.name ?? gift.species)
          : gift.itemCode === "MEMORY_SHARD"
            ? "Dragon Seals"
            : gift.itemCode === eggItemCode
              ? "Rainbow Gacha Eggs"
              : (gift.itemCode ?? "Reward");
      return `<li>${escapeHtml(name)} × ${gift.quantity}</li>`;
    })
    .join("");
  return `<article class="h-service-card">
    <div><h3>${escapeHtml(mail.subject)}</h3><small>${formatDate.format(new Date(mail.createdAt))}</small>
    ${attachments ? `<ul>${attachments}</ul>` : ""}
    ${!state && mail.expiresAt && attachments ? `<small>Expires ${formatDate.format(new Date(mail.expiresAt))}</small>` : ""}</div>
    ${state ? `<strong class="h-service-tag">${state}</strong>` : attachments ? `<button class="g-primary" data-claim="${escapeHtml(mail.id)}">Claim</button>` : ""}
  </article>`;
}

export function showMail(
  open: OpenHomeDialog,
  signedIn: boolean,
  claim: (id: string) => Promise<void>,
  refreshBadge: () => void,
): void {
  open(
    '<h2 id="g-dialog-title">Mail</h2><p class="h-service-status" role="status"></p><div class="h-service-list"></div><button class="g-text-button" data-more-mail hidden>Load more</button>',
    (overlay) => {
      const status = overlay.querySelector<HTMLElement>(".h-service-status")!;
      const list = overlay.querySelector<HTMLElement>(".h-service-list")!;
      const more =
        overlay.querySelector<HTMLButtonElement>("[data-more-mail]")!;
      const messages: PlayerMail[] = [];
      let after: string | undefined;
      let pending = false;
      if (!signedIn) {
        status.textContent = "Your mailbox is empty in this preview.";
        return;
      }
      const load = async () => {
        if (pending) return;
        pending = true;
        more.disabled = true;
        status.textContent = "Loading mail…";
        try {
          const page = await players.mail(after);
          if (!overlay.isConnected) return;
          messages.push(...page);
          list.insertAdjacentHTML("beforeend", page.map(mailCard).join(""));
          after = page[page.length - 1]?.id;
          status.textContent = messages.length ? "" : "Your mailbox is empty.";
          more.hidden = page.length < 25;
          more.textContent = "Load more";
          const unread = page
            .filter((mail) => !mail.readAt)
            .map((mail) => mail.id);
          if (unread.length)
            void players
              .readMail(unread)
              .then(refreshBadge)
              .catch(() => {});
          else refreshBadge();
        } catch (error) {
          status.textContent = errorMessage(error);
          more.hidden = false;
          more.textContent = "Retry";
        } finally {
          more.disabled = false;
          pending = false;
        }
      };
      more.addEventListener("click", () => void load());
      list.addEventListener("click", async (event) => {
        const button = (event.target as Element).closest<HTMLButtonElement>(
          "[data-claim]",
        );
        const mail = messages.find(
          (message) => message.id === button?.dataset.claim,
        );
        if (!button || !mail || pending) return;
        pending = true;
        button.disabled = true;
        status.textContent = "Claiming reward…";
        try {
          await claim(mail.id);
          mail.claimedAt = new Date().toISOString();
          button.closest(".h-service-card")!.outerHTML = mailCard(mail);
          status.textContent = "Reward claimed.";
          overlay.querySelector<HTMLButtonElement>("[data-close]")!.focus();
        } catch (error) {
          status.textContent = errorMessage(error);
        } finally {
          pending = false;
          button.disabled = false;
          refreshBadge();
        }
      });
      void load();
    },
  );
}
