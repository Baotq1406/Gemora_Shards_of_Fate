import { shopOffers, type ShopOffer } from "@gemora/game-core/shop";
import { errorMessage } from "../api/http";
import type { OpenHomeDialog } from "./home-services";
import "./home-shop.css";

type Tab = "materials" | "exchange";
interface ShopActions {
  preview: boolean;
  balance(tab: Tab): number;
  buy(offer: ShopOffer, quantity: number): Promise<void>;
  back?: { label: string; open(): void };
}
const art = (id: string) => `<img src="/art/items/${id}.webp" alt="">`;

// Both shop entrances use the same catalog. Only the owner of the active account may debit its inventory.
export function showShop(
  open: OpenHomeDialog,
  initial: Tab,
  actions: ShopActions,
) {
  open(
    `<div class="island-shop">
    <header class="island-shop-header"><h2 id="g-dialog-title">Shop</h2><div class="island-shop-balance"></div></header>
    <div class="island-shop-body"><nav aria-label="Shop categories"><button data-tab="exchange">${art("dragon-seal")} Seal Exchange</button><button data-tab="materials">${art("gold-coin")} Forge Supplies</button></nav>
    <section class="island-shop-content"><div class="shop-catalog"></div></section></div>
    <section class="island-shop-purchase" aria-label="Purchase details" hidden></section>
    <footer><span role="status">${actions.preview ? "Shop preview" : ""}</span>${actions.back ? `<button data-action="back">${actions.back.label}</button>` : ""}</footer></div>`,
    (overlay, close, signal) => {
      const host = overlay.querySelector<HTMLElement>(".island-shop")!;
      const panel = host.querySelector<HTMLElement>(".island-shop-purchase")!;
      const status = host.querySelector<HTMLElement>('[role="status"]')!;
      let tab = initial,
        selected: ShopOffer | undefined,
        quantity = 1,
        busy = false;
      const currency = () => (tab === "exchange" ? "Dragon Seals" : "Gold");
      const currencyArt = () =>
        art(tab === "exchange" ? "dragon-seal" : "gold-coin");
      function drawCatalog() {
        host.querySelector(".island-shop-balance")!.innerHTML =
          `${currencyArt()} <b>${actions.balance(tab)}</b> ${currency()}`;
        host
          .querySelectorAll<HTMLElement>("[data-tab]")
          .forEach((b) =>
            b.setAttribute("aria-pressed", String(tab === b.dataset.tab)),
          );
        const groups =
          tab === "materials"
            ? ["Forge"]
            : ["Summon", "Pet growth", "Equipment"];
        host.querySelector(".shop-catalog")!.innerHTML = groups
          .map(
            (group) =>
              `<h3>${group}</h3><div class="island-shop-grid">${shopOffers
                .filter((o) => o.group === group)
                .map(
                  (
                    o,
                  ) => `<button class="island-shop-card" data-offer="${o.code}">
        <span class="island-shop-art">${art(o.art)}</span><strong>${o.name}</strong><small>${o.use}</small>
        <span class="island-shop-price">${currencyArt()} ${o.price} ${currency()}</span></button>`,
                )
                .join("")}</div>`,
          )
          .join("");
      }
      function drawPanel() {
        panel.hidden = !selected;
        if (!selected) {
          panel.innerHTML = "";
          return;
        }
        const total = selected.price * quantity,
          left = actions.balance(tab) - total;
        panel.innerHTML = `<h3>${selected.name} ×${selected.amount * quantity}</h3>
        <div class="island-shop-quantity"><button data-action="less" aria-label="Decrease quantity" ${quantity === 1 ? "disabled" : ""}>−</button><output>${quantity}</output><button data-action="more" aria-label="Increase quantity" ${quantity === 99 ? "disabled" : ""}>+</button></div>
        <p>${total} ${currency()} · ${left < 0 ? `Need ${-left} more ${currency()}` : `${left} ${currency()} left`}</p>
        <div class="island-shop-actions"><button data-action="cancel">Cancel</button><button class="island-shop-primary" data-action="buy" ${left < 0 || busy ? "disabled" : ""}>${tab === "exchange" ? "Exchange" : "Buy"}</button></div>`;
      }
      drawCatalog();
      host.addEventListener("click", async (event) => {
        const b = (event.target as Element).closest<HTMLButtonElement>(
          "button",
        );
        if (!b || b.disabled || busy) return;
        const { action, offer, tab: next } = b.dataset;
        if (action === "back") {
          close();
          actions.back?.open();
          return;
        }
        if (next) {
          tab = next as Tab;
          selected = undefined;
          status.textContent = "";
          drawCatalog();
        }
        if (offer) {
          selected = shopOffers.find((o) => o.code === offer);
          quantity = 1;
          status.textContent = "";
        }
        if (action === "less") quantity--;
        if (action === "more") quantity++;
        const target = selected?.code;
        if (action === "buy" && selected) {
          busy = true;
          drawPanel();
          try {
            await actions.buy(selected, quantity);
            if (signal.aborted) return;
            status.textContent = `Received ${selected.amount * quantity} × ${selected.name}.`;
            selected = undefined;
            drawCatalog();
          } catch (error) {
            if (!signal.aborted) status.textContent = errorMessage(error);
          } finally {
            busy = false;
          }
        }
        if (signal.aborted) return;
        if (action === "cancel") selected = undefined;
        drawPanel();
        if (!selected && target)
          host.querySelector<HTMLElement>(`[data-offer="${target}"]`)?.focus();
        if (selected)
          (
            panel.querySelector<HTMLElement>(
              `[data-action="${action === "less" || action === "more" ? action : "buy"}"]:not(:disabled)`,
            ) ?? panel.querySelector<HTMLElement>('[data-action="cancel"]')
          )?.focus();
      });
    },
  );
}
