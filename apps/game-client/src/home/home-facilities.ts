import { companionPets as pets } from "../team/companion-pets";
import type { OpenHomeDialog } from "./home-services";
import { forgeGoldCost, forgeOreCost, type ShopPreview } from "./shop-preview";
export interface FacilityState {
  pet: number;
  item: string;
  filter: string;
}
type Kind = "Pets" | "Forge" | "Bag";
const items = [
  {
    id: "blade",
    name: "Ember blade",
    type: "Equipment",
    art: "/art/items/ember-blade.webp",
    count: 1,
    stat: "Attack",
    current: 12,
    next: 15,
  },
  {
    id: "guard",
    name: "Leafguard",
    type: "Equipment",
    art: "/art/items/leafguard.webp",
    count: 1,
    stat: "Defense",
    current: 8,
    next: 10,
  },
  {
    id: "shard",
    name: "Crystal shard",
    type: "Materials",
    art: "/art/items/crystal-shard.webp",
    stat: "",
    current: 0,
    next: 0,
  },
  {
    id: "ore",
    name: "Iron ore",
    type: "Materials",
    art: "/art/items/iron-ore.webp",
    stat: "",
    current: 0,
    next: 0,
  },
];

export function showFacility(
  initial: Kind,
  open: OpenHomeDialog,
  state: FacilityState,
  stock: ShopPreview,
  getOre: (quantity: number) => void,
  team?: { tabs: string; open: () => void },
): void {
  const itemCount = (item: (typeof items)[number]) =>
    item.id === "ore" || item.id === "shard"
      ? stock.materials[item.id]
      : item.count;
  let kind = initial;
  open('<div class="h-facility"></div>', (overlay, close) => {
    overlay.querySelector(".g-dialog")!.classList.add("h-facility-dialog");
    const host = overlay.querySelector<HTMLElement>(".h-facility")!;
    const draw = () => {
      const item = items.find((i) => i.id === state.item) || items[0];
      const missingOre = Math.max(0, forgeOreCost - stock.materials.ore);
      const forgeCost = `<p class="h-cost">${forgeGoldCost} Gold · Iron Ore ${stock.materials.ore}/${forgeOreCost}</p>${missingOre ? '<button class="g-primary" data-get-ore>Get Iron Ore</button>' : '<p class="h-cost">Iron Ore ready</p>'}`;
      const list =
        kind === "Forge"
          ? items.filter((i) => i.type === "Equipment")
          : items.filter(
              (i) => state.filter === "All" || i.type === state.filter,
            );
      const detail =
        kind === "Pets"
          ? `<img class="h-pet-portrait" src="${pets[state.pet].image}" alt="${pets[state.pet].name}"><h3>${pets[state.pet].name}</h3><p>Lv. 1 → Lv. 2</p><div class="h-stat">Attack <b>12 → 15</b></div><p class="h-cost">100 Gold · 3 Crystal shards</p>`
          : `<img class="h-item-art" src="${item.art}" alt=""><h3>${item.name}</h3>${kind === "Forge" ? `<p>Lv. 1 → Lv. 2</p><div class="h-stat">${item.stat} <b>${item.current} → ${item.next}</b></div>${forgeCost}` : `<p>${item.type} · ×${itemCount(item)}</p>`}`;
      host.innerHTML = `<header><h2 id="g-dialog-title">${kind}</h2><span class="h-sample">Preview · Sample collection</span></header>${kind === "Bag" ? `<div class="h-filters" aria-label="Item filters">${["All", "Equipment", "Materials"].map((f) => `<button data-filter="${f}" aria-pressed="${state.filter === f}">${f}</button>`).join("")}</div>` : ""}<div class="h-facility-body"><div class="h-collection" aria-label="${kind === "Pets" ? "Choose a pet" : "Choose an item"}">${kind === "Pets" ? pets.map((p, i) => `<button data-pet="${i}" aria-pressed="${state.pet === i}"><img class="h-pet-thumb" src="${p.image}" alt=""><strong>${p.name}</strong><small>Lv. 1</small></button>`).join("") : list.map((i) => `<button data-item="${i.id}" aria-pressed="${state.item === i.id}"><img class="h-item-icon" src="${i.art}" alt=""><strong>${i.name}</strong><small>×${itemCount(i)}</small></button>`).join("") || "<p>No items in this category.</p>"}</div><section class="h-detail" aria-label="Selection details">${detail}${kind === "Bag" ? (item.type === "Equipment" ? '<button class="g-primary" data-to-forge>Go to Forge</button>' : "<p>Used for upgrades</p>") : '<button class="g-primary" disabled>Upgrade</button><p class="h-unavailable">Upgrades coming soon</p>'}</section></div><p class="h-sample-note">Sample values only. Your account and items are unchanged.</p>`;
      if (team)
        host.querySelector("header")!.insertAdjacentHTML("afterend", team.tabs);
    };
    host.addEventListener("click", (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>("button");
      if (!button) return;
      if (button.hasAttribute("data-get-ore")) {
        close();
        getOre(forgeOreCost - stock.materials.ore);
        return;
      }
      if (team && button.hasAttribute("data-pets-team")) {
        close();
        team.open();
        return;
      }
      let focus = "";
      if (button.dataset.pet !== undefined) {
        state.pet = Number(button.dataset.pet);
        focus = `[data-pet="${state.pet}"]`;
      } else if (button.dataset.item) {
        state.item = button.dataset.item;
        focus = `[data-item="${state.item}"]`;
      } else if (button.dataset.filter) {
        state.filter = button.dataset.filter;
        const first = items.find(
          (i) => state.filter === "All" || i.type === state.filter,
        );
        if (
          first &&
          !items.some(
            (i) =>
              i.id === state.item &&
              (state.filter === "All" || i.type === state.filter),
          )
        )
          state.item = first.id;
        focus = `[data-filter="${state.filter}"]`;
      } else if (button.hasAttribute("data-to-forge")) {
        kind = "Forge";
        focus = `[data-item="${state.item}"]`;
      } else return;
      draw();
      host.querySelector<HTMLElement>(focus)?.focus();
    });
    if (
      kind === "Forge" &&
      items.find((i) => i.id === state.item)?.type !== "Equipment"
    )
      state.item = "blade";
    draw();
  });
}
