import { petCatalog, type PetSpecies } from "@gemora/game-core/catalog";
import { shrinePool } from "@gemora/game-core/economy";
import { svg } from "../app/icons";
import type { OpenHomeDialog } from "./home-services";
import { materials, type Material, type ShopPreview } from "./shop-preview";
import "./home-shop.css";

const gold = '<img src="/art/items/gold-coin.webp" alt="">';
const shard = '<img src="/art/items/memory-shard.webp" alt="">';
const offers = [
  ...shrinePool[4].map((pet) => ({ pet, stars: 4, price: 50 })),
  ...shrinePool[5].map((pet) => ({ pet, stars: 5, price: 150 })),
];

type ShopEntry =
  | { tab: "materials"; material?: Material; amount?: number }
  | { tab: "exchange" };

export function showShop(
  open: OpenHomeDialog,
  stock: ShopPreview,
  entry: ShopEntry,
  links: {
    back?: { label: string; open: () => void };
  },
) {
  open(
    `<div class="island-shop">
      <header class="island-shop-header"><h2 id="g-dialog-title">Shop</h2><div class="island-shop-balance"></div></header>
      <div class="island-shop-body">
        <nav aria-label="Shop categories"><button data-shop="materials">${svg("bag")} Materials</button><button data-shop="exchange">${shard} Shard Exchange</button></nav>
        <section class="island-shop-content"><div class="island-shop-grid"></div><p class="island-shop-message" role="status"></p></section>
      </div>
      <section class="island-shop-purchase" aria-label="Purchase details" hidden></section>
      <footer><span>Shop preview</span>${links.back ? `<button data-shop="back">${links.back.label}</button>` : ""}</footer>
    </div>`,
    (overlay, close) => {
      const host = overlay.querySelector<HTMLElement>(".island-shop")!;
      const grid = host.querySelector<HTMLElement>(".island-shop-grid")!;
      const balance = host.querySelector<HTMLElement>(".island-shop-balance")!;
      const message = host.querySelector<HTMLElement>(".island-shop-message")!;
      const panel = host.querySelector<HTMLElement>(".island-shop-purchase")!;
      let tab = entry.tab;
      let material = entry.tab === "materials" ? entry.material : undefined;
      let quantity = entry.tab === "materials" ? (entry.amount ?? 1) : 1;
      let pet: PetSpecies | undefined;

      function drawCatalog() {
        const isMaterials = tab === "materials";
        grid.dataset.category = tab;
        balance.innerHTML = isMaterials
          ? `${gold}<b>${stock.gold}</b> Gold`
          : `${shard}<b>${stock.shards}</b> Memory Shards`;
        host.querySelectorAll("nav button").forEach((button) => {
          button.setAttribute(
            "aria-pressed",
            String(button.getAttribute("data-shop") === tab),
          );
        });
        grid.innerHTML = isMaterials
          ? (
              Object.entries(materials) as [
                Material,
                (typeof materials)[Material],
              ][]
            )
              .map(
                ([
                  id,
                  item,
                ]) => `<button class="island-shop-card" data-material="${id}">
                <span class="island-shop-art"><img src="${item.art}" alt=""></span><strong>${item.name}</strong>
                <small>${item.use}</small><span class="island-shop-price">${gold} ${item.price} Gold</span>
                <span class="island-shop-owned">Owned ${stock.materials[id]}</span></button>`,
              )
              .join("")
          : offers
              .map((offer) => {
                const data = petCatalog[offer.pet];
                const owned = stock.owned.has(offer.pet);
                return `<button class="island-shop-card" data-shop-pet="${offer.pet}" ${owned ? "disabled" : ""}>
                <span class="island-shop-art" data-element="${data.element}">${svg("spark")}</span>
                <strong>${data.name}</strong><small>${data.element} · ${offer.stars}★</small>
                <span class="island-shop-price">${owned ? "Owned" : `${shard} ${offer.price} Shards`}</span></button>`;
              })
              .join("");
      }

      function drawPurchase() {
        const item = material && materials[material];
        const offer = offers.find((entry) => entry.pet === pet);
        if (!item && !offer) {
          panel.hidden = true;
          panel.innerHTML = "";
          return;
        }
        const total = item ? item.price * quantity : offer!.price;
        const left = (item ? stock.gold : stock.shards) - total;
        const currency = item ? "Gold" : "Memory Shards";
        panel.hidden = false;
        panel.innerHTML = `<h3>${item ? item.name : petCatalog[offer!.pet].name}</h3>
          ${item ? `<div class="island-shop-quantity" role="group" aria-label="Quantity"><button data-shop="less" aria-label="Decrease quantity" ${quantity <= 1 ? "disabled" : ""}>−</button><output>${quantity}</output><button data-shop="more" aria-label="Increase quantity" ${quantity >= 99 ? "disabled" : ""}>+</button></div>` : ""}
          <p>${total} ${currency} · ${left < 0 ? `Need ${-left} more ${currency}` : `${left} ${currency} left`}</p>
          <div class="island-shop-actions"><button data-shop="cancel">Cancel</button><button class="island-shop-primary" data-shop="buy" ${left < 0 ? "disabled" : ""}>${item ? "Buy" : "Exchange"}</button></div>`;
      }

      function focusAction(action: string) {
        const button = panel.querySelector<HTMLButtonElement>(
          `[data-shop="${action}"]`,
        );
        (button && !button.disabled
          ? button
          : panel.querySelector<HTMLButtonElement>("button:not(:disabled)")
        )?.focus();
      }

      drawCatalog();
      drawPurchase();
      // The dialog first focuses its close button. A Forge shortcut starts in the purchase panel.
      if (material) queueMicrotask(() => focusAction("buy"));
      host.addEventListener("click", (event) => {
        const button = (event.target as Element).closest<HTMLButtonElement>(
          "button",
        );
        if (!button || button.disabled) return;
        const action = button.dataset.shop;
        if (action === "back") {
          close();
          links.back?.open();
          return;
        }
        if (action === "materials" || action === "exchange") {
          tab = action;
          material = pet = undefined;
          message.textContent = "";
          drawCatalog();
        } else if (button.dataset.material || button.dataset.shopPet) {
          material = button.dataset.material as Material | undefined;
          pet = button.dataset.shopPet as PetSpecies | undefined;
          quantity = 1;
          message.textContent = "";
        } else if (action === "more" || action === "less") {
          quantity += action === "more" ? 1 : -1;
          drawPurchase();
          focusAction(action);
          return;
        } else if (action === "buy" || action === "cancel") {
          const target = material
            ? `[data-material="${material}"]`
            : `[data-shop-pet="${pet}"]`;
          if (action === "buy") {
            if (material) {
              const item = materials[material];
              stock.gold -= item.price * quantity;
              stock.materials[material] += quantity;
              message.textContent = `Purchased ${quantity} × ${item.name}.`;
            } else if (pet) {
              stock.shards -= offers.find((offer) => offer.pet === pet)!.price;
              stock.owned.add(pet);
              message.textContent = `${petCatalog[pet].name} added to your preview collection.`;
            }
            drawCatalog();
            message.classList.remove("is-purchased");
            requestAnimationFrame(() => message.classList.add("is-purchased"));
          }
          material = pet = undefined;
          drawPurchase();
          (
            grid.querySelector<HTMLButtonElement>(`${target}:not(:disabled)`) ??
            host.querySelector<HTMLButtonElement>('nav [aria-pressed="true"]')
          )?.focus();
          return;
        } else return;
        drawPurchase();
        if (!panel.hidden) focusAction("buy");
      });
    },
  );
}
