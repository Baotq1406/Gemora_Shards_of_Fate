import {
  bagCapacity,
  catalystCode,
  upgradeRecipe,
  equipmentStars,
  salvageYield,
  stoneCode,
  summonTicketCode,
} from "@gemora/game-core/economy";
import { enhancedBonus } from "@gemora/game-core";
import { isPetSpecies, petCatalog } from "@gemora/game-core/catalog";
import { errorMessage } from "../api/http";
import type { GearItem, Economy } from "../api/players";
import { bonusText, equipmentIcon, setInfo } from "../team/pet-equipment";
import { escapeHtml as esc, type OpenHomeDialog } from "./home-services";
import { shopOffers } from "@gemora/game-core/shop";
import "../app/collection-dialog.css";
import "./inventory.css";

type Bag = { gear: GearItem[]; stacks: Economy["inventory"] };
export interface InventoryActions {
  load(): Promise<Bag>;
  enhance(id: string, level: number): Promise<void>;
  dismantle(id: string): Promise<void>;
}
const resources: Record<string, [string, string]> = {
  RAINBOW_GACHA_EGG: [
    "rainbow-gacha-egg",
    "Use at the Prism Shrine to summon dragons and equipment.",
  ],
  [summonTicketCode]: [
    "prism-relic",
    "Use one ticket for a free summon at the Prism Shrine.",
  ],
  ...Object.fromEntries(
    shopOffers
      .filter((o) => o.group === "Pet growth")
      .map((o) => [o.code, [o.art, o.use] as [string, string]]),
  ),
  MEMORY_SHARD: [
    "dragon-seal",
    "A keepsake from duplicate dragons. Redeem at the Seal Exchange.",
  ],
  UPGRADE_STONE: [
    "upgrade-stone",
    "Material for enhancing equipment. Obtained by dismantling equipment at the Forge.",
  ],
  WILD_DRAKE_SCALE: [
    "wild-drake-scale",
    "Found in Forest Chests from stages 9 and 10 of Whispering Woods. One scale is required at +3, +6 and +9.",
  ],
  IRON_ORE: ["iron-ore", "Crafting material."],
  CRYSTAL_SHARD: ["crystal-shard", "Material for companion upgrades."],
};
const itemArt = (code: string) =>
  resources[code]
    ? `<img src="/art/items/${resources[code][0]}.webp" alt="">`
    : '<span aria-hidden="true">◇</span>';
const stoneArt = itemArt(stoneCode);
type Screen = "Bag" | "Forge";

export function showEquipmentForge(
  parent: HTMLDialogElement,
  actions: InventoryActions,
  itemId: string,
  done: () => void,
) {
  // Keep Pets and its current picker mounted while Forge owns focus.
  const dialog = document.createElement("dialog");
  const overlay = document.createElement("div");
  const lifetime = new AbortController();
  dialog.className = "inventory-forge-sheet";
  dialog.setAttribute("aria-labelledby", "equipment-forge-title");
  dialog.append(overlay);
  parent.append(dialog);
  dialog.addEventListener("click", (event) => event.stopPropagation());
  dialog.addEventListener("keydown", (event) => event.stopPropagation());
  dialog.addEventListener("cancel", (event) => {
    if (overlay.querySelector("[inert]")) event.preventDefault();
  });
  dialog.addEventListener("close", () => {
    lifetime.abort();
    dialog.remove();
    done();
  });
  showInventory(
    (content, bind) => {
      overlay.innerHTML = `<section class="g-dialog">${content}</section>`;
      bind?.(overlay, () => dialog.close(), lifetime.signal);
    },
    "Forge",
    actions,
    itemId,
  );
  dialog.showModal();
}

export function showInventory(
  open: OpenHomeDialog,
  initial: Screen,
  actions: InventoryActions,
  forgeItem?: string,
) {
  const titleId = forgeItem ? "equipment-forge-title" : "g-dialog-title";
  open(
    `<div class="inventory-panel"><header class="collection-header"><h2 id="${titleId}">${initial}</h2></header><div class="inventory-content"></div><p class="inventory-status" role="status"></p></div>`,
    (overlay, close, signal) => {
      const frame = overlay.querySelector<HTMLElement>(".g-dialog")!;
      frame.classList.add("collection-dialog", "inventory-dialog");
      frame.dataset.theme = initial.toLowerCase();
      const title = overlay.querySelector<HTMLElement>("#" + titleId)!;
      const content = overlay.querySelector<HTMLElement>(".inventory-content")!;
      const status = overlay.querySelector<HTMLElement>(".inventory-status")!;
      let screen = initial;
      let tab: "Equipment" | "Items" = "Equipment";
      let bag: Bag = { gear: [], stacks: [] };
      let selected = forgeItem;
      let mode: "dismantle" | "enhance" = forgeItem ? "enhance" : "dismantle";
      let confirming = false;
      let busy = false;
      function draw(resetGrid = false) {
        const scrollTop = resetGrid
          ? 0
          : (content.querySelector(".inventory-grid")?.scrollTop ?? 0);
        title.textContent = screen;
        const forge = screen === "Forge";
        frame.dataset.theme = forge ? "forge" : "bag";
        const loose = bag.gear.filter((item) => !item.equippedSpecies);
        const enhancing = forge && mode === "enhance";
        const gear = enhancing ? bag.gear : loose;
        const stacks = bag.stacks.filter((item) => item.quantity > 0);
        const stones =
          stacks.find((item) => item.itemCode === stoneCode)?.quantity ?? 0;
        const equipment = forge || tab === "Equipment";
        const count = equipment ? gear.length : stacks.length;
        const entries = equipment
          ? gear.map((g) => ({
              id: g.id,
              name: g.name + (g.level ? " +" + g.level : ""),
              owner: g.equippedSpecies,
              level: g.level ?? 0,
              art: equipmentIcon(g.itemCode) || itemArt(g.itemCode),
              stars: equipmentStars(g.itemCode),
              quantity: 0,
              description: bonusText(g),
              yield: salvageYield(g.itemCode),
            }))
          : stacks.map((s) => ({
              id: s.itemCode,
              name: s.item.name,
              owner: null,
              level: 0,
              art: itemArt(s.itemCode),
              stars: undefined,
              quantity: s.quantity,
              description: resources[s.itemCode]?.[1] ?? "Inventory item.",
              yield: 0,
            }));
        const item =
          entries.find((entry) => entry.id === selected) ?? entries[0];
        selected = item?.id;
        const copy = equipment
          ? gear.find((g) => g.id === selected)
          : undefined;
        const set = copy && setInfo(copy.itemCode);
        const level = copy?.level ?? 0;
        const owner = copy?.equippedSpecies;
        const location =
          copy && owner && isPetSpecies(owner)
            ? `${petCatalog[owner].name} · Slot ${copy.equipSlot}`
            : owner;
        const recipe = upgradeRecipe(level);
        const scales =
          stacks.find((i) => i.itemCode === catalystCode)?.quantity ?? 0;
        let enhancePanel = "";
        if (enhancing && copy) {
          if (recipe) {
            const bonus = enhancedBonus(
              copy.baseBonus ?? copy.bonus,
              recipe.next,
            );
            enhancePanel = `<div class="inventory-enhancement">
              <div><small>Current · +${level}</small><b>${esc(bonusText(copy))}</b></div>
              <div><small>After enhancement · +${recipe.next}</small><b>${esc(bonusText({ ...copy, bonus }))}</b></div>
              </div>
              <div class="inventory-materials">
                <div class="inventory-yield">${stoneArt}<span>Upgrade Stones</span><strong data-short="${stones < recipe.stones}">${stones} / ${recipe.stones}</strong></div>
                ${recipe.scales ? `<div class="inventory-yield">${itemArt(catalystCode)}<span>Wild Drake Scale</span><strong data-short="${scales < recipe.scales}">${scales} / ${recipe.scales}</strong></div>` : ""}
              </div>
              ${recipe.scales && scales < recipe.scales ? "<p>Earn a scale by winning in Whispering Woods.</p>" : ""}
              <button class="inventory-primary" data-enhance ${stones < recipe.stones || scales < recipe.scales ? "disabled" : ""}>Enhance to +${recipe.next}</button>`;
          } else enhancePanel = "<strong>Max level +9</strong>";
        }
        const cells = entries
          .map(
            (entry) =>
              `<button type="button" class="inventory-slot" data-tier="${entry.stars ?? ""}" data-id="${esc(entry.id)}" aria-label="${esc(entry.name)}" aria-pressed="${entry.id === selected}">${entry.art}
              ${entry.owner ? '<i class="inventory-worn" title="Equipped">◆</i>' : ""}
              ${entry.level ? `<span class="inventory-slot-level">+${entry.level}</span>` : ""}
              ${entry.stars ? `<small>${"★".repeat(entry.stars)}</small>` : entry.quantity ? `<b>×${entry.quantity}</b>` : ""}</button>`,
          )
          .join("");
        const tabs = (["Equipment", "Items"] as const)
          .map(
            (name) =>
              `<button type="button" data-tab="${name}" aria-pressed="${tab === name}">${name} <small>${name === "Equipment" ? gear.length : stacks.length}/${bagCapacity}</small></button>`,
          )
          .join("");
        content.innerHTML = `<div class="inventory-nav">${forge ? `<button data-mode="enhance" aria-pressed="${enhancing}">Enhance</button><button data-mode="dismantle" aria-label="Dismantle mode" aria-pressed="${!enhancing}">Dismantle</button><span class="stone-balance">${stoneArt} ${stones} Upgrade Stones</span>` : tabs}</div>
        <div class="inventory-body"><div class="inventory-grid" role="group" aria-label="${equipment ? "Equipment" : "Items"} slots">${cells}${'<span class="inventory-slot empty" aria-hidden="true"></span>'.repeat(forge ? 0 : Math.max(0, bagCapacity - count))}${forge && !count ? '<p class="inventory-grid-empty">No equipment available.</p>' : ""}</div>
        <section class="inventory-inspect" aria-label="Item details">${
          item
            ? `<div class="inventory-item-head" data-tier="${item.stars ?? ""}">
        <div class="inventory-emblem">${item.art}</div><div>
        ${item.stars ? `<small class="inventory-rarity" aria-label="${item.stars} stars">${"★".repeat(item.stars)}</small>` : ""}<h3>${esc(item.name)}</h3>${location ? `<p>${esc(location)}</p>` : ""}
        ${item.quantity ? `<p>Owned <strong>×${item.quantity}</strong></p>` : ""}
        </div></div>
        ${enhancing && recipe ? "" : `<p class="inventory-description">${esc(item.description)}</p>`}
        ${set ? `<p class="inventory-set">${set}</p>` : ""}
        ${
          enhancing
            ? enhancePanel
            : forge
              ? `<div class="inventory-yield">${stoneArt}<span>Upgrade Stones received</span><strong>+${item.yield}</strong></div>
        ${confirming ? `<p>Consume this copy of ${esc(item.name)}?</p><div class="inventory-confirm"><button class="inventory-secondary" data-cancel>Cancel</button><button class="inventory-primary" data-confirm>Confirm dismantle</button></div>` : `<button class="inventory-primary" data-dismantle ${item.yield ? "" : "disabled"}>Dismantle</button>`}`
              : equipment
                ? '<button class="inventory-primary" data-forge>Go to Forge</button>'
                : ""
        }
        `
            : `<p>${equipment ? "No unequipped gear." : "No items yet."}</p>`
        }</section></div>
        ${forge ? `<footer><button class="inventory-secondary" data-bag>${forgeItem ? "Back to equipment" : "Back to Bag"}</button><small>Equipment ${loose.length}/${bagCapacity}</small></footer>` : ""}`;
        content.querySelector(".inventory-grid")!.scrollTop = scrollTop;
      }
      async function load(note = "") {
        title.textContent = screen;
        status.textContent = "Loading inventory…";
        busy = true;
        try {
          bag = await actions.load();
          if (signal.aborted) return;
          draw();
          status.textContent = note;
        } catch (error) {
          if (signal.aborted) return;
          content.innerHTML =
            '<button class="inventory-secondary" data-retry>Retry</button>';
          status.textContent = errorMessage(error);
        } finally {
          busy = false;
        }
      }
      content.addEventListener("click", async (event) => {
        const button = (event.target as Element).closest<HTMLButtonElement>(
          "button",
        );
        if (!button || busy) return;
        const d = button.dataset;
        status.textContent = "";
        if ("retry" in d) return void load();
        if ("enhance" in d && selected && mode === "enhance") {
          const copy = bag.gear.find((g) => g.id === selected)!;
          const level = copy.level ?? 0;
          busy = true;
          content.inert = true;
          try {
            await actions.enhance(copy.id, level);
            if (!signal.aborted)
              await load(`${copy.name} enhanced to +${level + 1}.`);
          } catch (error) {
            if (!signal.aborted) await load(errorMessage(error));
          } finally {
            busy = false;
            content.inert = false;
          }
          return;
        }
        if ("confirm" in d && confirming && selected) {
          confirming = false;
          busy = true;
          const copy = bag.gear.find((g) => g.id === selected)!;
          content.inert = true;
          try {
            await actions.dismantle(copy.id);
            selected = undefined;
            if (!signal.aborted)
              await load(
                `${copy.name} dismantled. +${salvageYield(copy.itemCode)} Upgrade Stones.`,
              );
          } catch (error) {
            if (!signal.aborted) await load(errorMessage(error));
          } finally {
            busy = false;
            content.inert = false;
          }
          return;
        }
        confirming = "dismantle" in d;
        if (d.mode === "enhance" || d.mode === "dismantle") mode = d.mode;
        if (d.id) selected = d.id;
        if (d.tab === "Equipment" || d.tab === "Items") {
          tab = d.tab;
          selected = undefined;
        }
        if ("forge" in d) screen = "Forge";
        if ("bag" in d) {
          if (forgeItem) return close();
          screen = "Bag";
          tab = "Equipment";
        }
        draw(Boolean(d.tab || d.mode || "bag" in d || "forge" in d));
        const focus = d.id
          ? `[data-id="${CSS.escape(d.id)}"]`
          : d.tab
            ? `[data-tab="${d.tab}"]`
            : confirming
              ? "[data-cancel]"
              : screen === "Forge"
                ? "[data-dismantle]"
                : "[data-forge]";
        content
          .querySelector<HTMLElement>(focus)
          ?.focus({ preventScroll: true });
      });
      void load();
    },
  );
}
