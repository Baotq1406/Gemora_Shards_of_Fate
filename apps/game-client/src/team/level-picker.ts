import { errorMessage } from "../api/http";
import { petCatalog, type PetSpecies } from "@gemora/game-core/catalog";
import type { GearItem } from "../api/players";
import {
  berryQuote,
  ascendPet,
  capCrystal,
  expBerries,
  expToNext,
  maxPetLevel,
  type PreviewGrowth,
} from "./pet-growth-preview";
import { total } from "./pet-profile";
import { format, stats } from "./pet-equipment";

/** Quantities belong to the sheet. The supplied growth access commits on confirmation. */
export function chooseLevel(
  host: HTMLElement,
  pet: PetSpecies,
  gear: GearItem[],
  growth: PreviewGrowth,
  done: () => void,
) {
  const state = growth.state(pet),
    amounts = expBerries.map(() => 0);
  const crystal = state.level === state.cap ? capCrystal(state.cap) : undefined;
  const ascended = crystal ? ascendPet(state) : undefined;
  const dialog = document.createElement("dialog");
  dialog.className = "gear-picker";
  dialog.setAttribute("aria-labelledby", "level-title");
  dialog.innerHTML = `<header><div><small>${petCatalog[pet].name}</small><h3 id="level-title">${crystal ? "Ascend" : "Level Up"}</h3></div><button type="button" data-dismiss aria-label="Close level preview">×</button></header>
    <div class="pet-berries"></div><div class="gear-compare" aria-live="polite"></div><button type="button" class="pet-primary" data-use></button><p role="status"></p>`;
  host.append(dialog);
  const offers = crystal ? [crystal] : expBerries;
  const materials = dialog.querySelector<HTMLElement>(".pet-berries")!;
  materials.innerHTML = offers
    .map(
      (o, i) =>
        `<div><img src="/art/items/${o.art}.webp" alt=""><span><b>${o.name}</b><small>${o.exp ? "+" + o.exp.toLocaleString("en-US") + " EXP · " : ""}Own ${growth.count(o.code)}</small></span>${crystal ? "×1" : `<button type="button" data-minus="${i}" aria-label="Remove one ${o.name}">−</button><strong data-quantity="${i}">0</strong><button type="button" data-plus="${i}" aria-label="Add one ${o.name}">+</button>`}</div>`,
    )
    .join("");
  const apply = dialog.querySelector<HTMLButtonElement>("[data-use]")!;
  function update() {
    const quote = berryQuote(state, amounts);
    const next = ascended ?? quote.after;
    const after = total(pet, gear, next.level),
      before = total(pet, gear, state.level);
    const statChange =
      next.level !== state.level
        ? `<dl class="pet-stats">${stats.map(([key, label]) => `<div data-stat="${key}"><dt>${label}</dt><dd>${format(key, before[key])} → ${format(key, after[key])}</dd></div>`).join("")}</dl>`
        : "";
    for (const [i, b] of expBerries.entries()) {
      if (crystal) break;
      dialog.querySelector<HTMLElement>(
        '[data-quantity="' + i + '"]',
      )!.textContent = String(amounts[i]);
      dialog.querySelector<HTMLButtonElement>(
        '[data-minus="' + i + '"]',
      )!.disabled = amounts[i] === 0;
      const added = amounts.map((n, j) => n + Number(i === j));
      dialog.querySelector<HTMLButtonElement>(
        '[data-plus="' + i + '"]',
      )!.disabled =
        amounts[i] >= growth.count(b.code) || !berryQuote(state, added).allowed;
    }
    const extra =
      quote.excess > 0
        ? (state.cap === maxPetLevel
            ? "Unused at max level: "
            : "Held for ascension: ") +
          quote.excess +
          " EXP"
        : "";
    const compare = dialog.querySelector(".gear-compare")!;
    compare.innerHTML = crystal
      ? `<b>Level cap ${state.cap} → ${next.cap}</b><span>${growth.count(crystal.code) ? "Consumes 1 " + crystal.name : "Available in the Dragon Seal shop."}</span>${statChange ? `<span>Lv. ${state.level} → ${next.level}</span>${statChange}` : ""}`
      : `<b>Lv. ${state.level} → ${next.level} · +${quote.exp.toLocaleString("en-US")} EXP</b><span>${next.level === maxPetLevel ? "Max level reached" : next.level < next.cap ? next.exp + " / " + expToNext(next.level) + " EXP" : "Level cap reached"}</span>${statChange}<span>${extra}</span>${!expBerries.some((b) => growth.count(b.code)) ? "<small>Get EXP berries in the Dragon Seal shop.</small>" : ""}`;
    apply.disabled = crystal ? growth.count(crystal.code) < 1 : !quote.allowed;
    apply.textContent = crystal ? "Use crystal" : "Use berries";
  }
  dialog.onkeydown = (e) => e.stopPropagation();
  dialog.onclose = () => {
    dialog.remove();
    done();
  };
  dialog.onclick = async (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>("button");
    if (!button || button.disabled) return;
    const d = button.dataset;
    if ("dismiss" in d) return dialog.close();
    if ("use" in d) {
      dialog.querySelectorAll("button").forEach((b) => (b.disabled = true));
      try {
        await growth.use(pet, amounts);
        dialog.close();
      } catch (error) {
        dialog.querySelector('[role="status"]')!.textContent =
          errorMessage(error);
        dialog.querySelectorAll("button").forEach((b) => (b.disabled = false));
        update();
      }
      return;
    }
    if (d.plus !== undefined) amounts[Number(d.plus)]++;
    if (d.minus !== undefined) amounts[Number(d.minus)]--;
    update();
  };
  update();
  dialog.showModal();
}
