import {
  bagCapacity,
  catalystCode,
  upgradeRecipe,
  equipmentStars,
  salvageYield,
  stoneCode,
} from "@gemora/game-core/economy";
import { enhancedBonus } from "@gemora/game-core";
import { errorMessage } from "../api/http";
import type { GearItem, Economy } from "../api/players";
import { bonusText, equipmentIcon } from "../team/pet-equipment";
import { escapeHtml as esc, type OpenHomeDialog } from "./home-services";
import "./inventory.css";

type Bag = { gear: GearItem[]; stacks: Economy["inventory"] };
interface InventoryActions {
  load(): Promise<Bag>;
  enhance(id: string, level: number): Promise<void>;
  dismantle(id: string): Promise<void>;
}
const resources: Record<string, [string, string]> = {
  RAINBOW_GACHA_EGG: [
    "rainbow-gacha-egg",
    "Use at the Prism Shrine to summon dragons and equipment.",
  ],
  MEMORY_SHARD: ["memory-shard", "Exchange Memory Shards for dragons."],
  UPGRADE_STONE: [
    "upgrade-stone",
    "Material for enhancing equipment. Obtained by dismantling equipment at the Forge.",
  ],
  WILD_DRAKE_SCALE: [
    "wild-drake-scale",
    "Win a PvE encounter in Whispering Woods. One scale is required at +3, +6 and +9.",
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

export function showInventory(
  open: OpenHomeDialog,
  initial: Screen,
  actions: InventoryActions,
) {
  open(
    '<div class="inventory-panel"><h2 id="g-dialog-title"></h2><div class="inventory-content"></div><p class="inventory-status" role="status"></p></div>',
    (overlay, _close, signal) => {
      overlay.querySelector(".g-dialog")!.classList.add("inventory-dialog");
      const title = overlay.querySelector<HTMLElement>("#g-dialog-title")!;
      const content = overlay.querySelector<HTMLElement>(".inventory-content")!;
      const status = overlay.querySelector<HTMLElement>(".inventory-status")!;
      let screen = initial;
      let tab: "Equipment" | "Items" = "Equipment";
      let bag: Bag = { gear: [], stacks: [] };
      let selected: string | undefined;
      let mode: "dismantle" | "enhance" = "dismantle";
      let confirming = false;
      let busy = false;
      function draw() {
        title.textContent = screen;
        const forge = screen === "Forge";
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
        const level = copy?.level ?? 0;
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
            enhancePanel = `<p><strong>+${level} → +${recipe.next}</strong> · ${esc(bonusText({ ...copy, bonus }))}</p>
              <div class="inventory-yield">${stoneArt}<span>Upgrade Stones <strong>${stones} / ${recipe.stones}</strong></span></div>
              ${recipe.scales ? `<div class="inventory-yield">${itemArt(catalystCode)}<span>Wild Drake Scale <strong>${scales} / 1</strong></span></div><p>Earn a scale by winning in Whispering Woods.</p>` : ""}
              <button class="g-primary" data-enhance ${stones < recipe.stones || scales < recipe.scales ? "disabled" : ""}>Enhance to +${recipe.next}</button>`;
          } else enhancePanel = "<strong>Max level +9</strong>";
        }
        const cells = entries
          .map(
            (entry) =>
              `<button type="button" class="inventory-slot" data-tier="${entry.stars ?? ""}" data-id="${esc(entry.id)}" aria-label="${esc(entry.name)}" aria-pressed="${entry.id === selected}">${entry.art}${entry.owner ? '<i class="inventory-worn" title="Equipped">◆</i>' : ""}${entry.stars ? `<small>${"★".repeat(entry.stars)}</small>` : `<b>×${entry.quantity}</b>`}</button>`,
          )
          .join("");
        const tabs = (["Equipment", "Items"] as const)
          .map(
            (name) =>
              `<button type="button" data-tab="${name}" aria-pressed="${tab === name}">${name} <small>${name === "Equipment" ? gear.length : stacks.length}/${bagCapacity}</small></button>`,
          )
          .join("");
        content.innerHTML = `<div class="inventory-nav">${forge ? `<button data-mode="enhance" aria-pressed="${enhancing}">Enhance</button><button data-mode="dismantle" aria-label="Dismantle mode" aria-pressed="${!enhancing}">Dismantle</button><span class="stone-balance">${stoneArt} ${stones} Upgrade Stones</span>` : tabs}</div>
        <div class="inventory-body"><div class="inventory-grid" aria-label="${equipment ? "Equipment" : "Items"} slots">${cells}${'<span class="inventory-slot empty" aria-hidden="true"></span>'.repeat(forge ? 0 : Math.max(0, bagCapacity - count))}</div>
        <section class="inventory-inspect" aria-label="Item details">${
          item
            ? `<div class="inventory-emblem" data-tier="${item.stars ?? ""}">${item.art}</div>
        ${item.stars ? `<small class="inventory-rarity">${item.stars} ★</small>` : ""}<h3>${esc(item.name)}</h3><p>${esc(item.description)}</p>${item.owner ? `<p>Equipped · ${esc(item.owner)}</p>` : ""}
        ${item.quantity ? `<p>Owned <strong>×${item.quantity}</strong></p>` : ""}
        ${
          enhancing
            ? enhancePanel
            : forge
              ? `<div class="inventory-yield">${stoneArt}<span>Receive<strong>${item.yield} Upgrade Stone${item.yield === 1 ? "" : "s"}</strong></span></div>
        ${confirming ? `<p>Consume this copy of ${esc(item.name)}?</p><button class="g-primary" data-confirm>Confirm dismantle</button><button class="g-text-button" data-cancel>Cancel</button>` : `<button class="g-primary" data-dismantle ${item.yield ? "" : "disabled"}>Dismantle</button>`}`
              : equipment
                ? '<button class="g-primary" data-forge>Go to Forge</button>'
                : ""
        }
        `
            : `<p>${equipment ? "No unequipped gear." : "No items yet."}</p>`
        }</section></div>
        ${forge ? `<footer><button class="g-text-button" data-bag>Back to Bag</button><small>Equipment ${loose.length}/${bagCapacity}</small></footer>` : ""}`;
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
            '<button class="g-text-button" data-retry>Retry</button>';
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
          screen = "Bag";
          tab = "Equipment";
        }
        draw();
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
