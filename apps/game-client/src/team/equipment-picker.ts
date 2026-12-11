import { SPECIES, type Species } from "@gemora/game-core";
import { equipmentRoomError } from "@gemora/game-core/economy";
import { isBattleSpecies } from "@gemora/game-core/catalog";
import type { GearItem } from "../api/players";
import { ApiError, errorMessage } from "../api/http";
import { escapeHtml as esc } from "../home/home-services";
import {
  equipmentIcon,
  equipmentOnPet,
  setInfo,
  bonusText,
  previewEquip,
  format,
  stats,
} from "./pet-equipment";
import { total } from "./pet-profile";
import { playSfx } from "../app/sfx";

export interface GearAccess {
  list(): Promise<GearItem[]>;
  worn(): Promise<GearItem[]>;
  forge(dialog: HTMLDialogElement, id: string, done: () => void): void;
  equip(
    pet: Species,
    slot: number,
    item: GearItem | undefined,
    current: GearItem | undefined,
  ): Promise<GearItem[]>;
}

function location(item?: GearItem) {
  if (!item?.equippedSpecies || !isBattleSpecies(item.equippedSpecies))
    return "Bag";
  return SPECIES[item.equippedSpecies].name + " · Slot " + item.equipSlot;
}

function equipmentLabel(item: GearItem) {
  return esc(item.name) + (item.level ? " +" + item.level : "");
}

/** A selection is local to this dialog. Only the confirmation sends a write, and
 * the returned inventory is authoritative for both sides of a cross-pet swap. */
export function chooseEquipment(
  host: HTMLElement,
  species: Species,
  slot: number,
  level: number,
  initial: GearItem[],
  access: GearAccess,
  done: (gear: GearItem[], saved: boolean, refreshNeeded: boolean) => void,
) {
  const dialog = document.createElement("dialog");
  dialog.className = "gear-picker equipment-picker";
  dialog.setAttribute("aria-labelledby", "gear-title");
  const target = `${SPECIES[species].name} · Slot ${slot}`;
  dialog.innerHTML = `<header><div><small>${target}</small><h3 id="gear-title">Choose equipment</h3></div><button data-dismiss aria-label="Close equipment">×</button></header>
  <div class="gear-tools"><label>Search<input autofocus type="search" placeholder="Item name"></label><label>Location<select><option value="all">All items</option><option value="bag">In bag</option><option value="worn">Equipped</option></select></label></div>
  <small data-count aria-live="polite"></small><div class="gear-results"></div>
  <nav class="gear-controls"><button data-prev>Previous</button><button data-next>Next</button><button data-empty>Leave slot empty</button></nav>
  <div class="gear-compare">
    <div class="gear-selection" aria-live="polite"></div>
    <details class="gear-details" hidden ${matchMedia("(min-height: 760px)").matches ? "open" : ""}>
      <summary>Stat and set changes</summary>
      <div class="gear-deltas"></div>
    </details>
  </div>
  <p role="status"></p><button data-refresh hidden>Retry loading equipment</button><div class="gear-actions"><button data-forge>Open Forge</button><button data-apply class="pet-primary">Equip</button></div>`;
  host.append(dialog);
  const find = <T extends HTMLElement>(q: string) =>
    dialog.querySelector<T>(q)!;
  const input = find<HTMLInputElement>("input"),
    filter = find<HTMLSelectElement>("select");
  const apply = find<HTMLButtonElement>("[data-apply]"),
    status = find("[role=status]");
  const list = find(".gear-results");
  const selection = find(".gear-selection");
  const details = find<HTMLDetailsElement>(".gear-details");
  const deltas = find(".gear-deltas");
  let items = initial,
    page = 0,
    busy = false,
    stale = false,
    saved = false;
  const worn = () =>
    items.find((i) => i.equippedSpecies === species && i.equipSlot === slot);
  // Undefined follows the current gear after a refresh. Null is an explicit unequip.
  let selected: string | null | undefined;
  const selectedId = () =>
    selected === undefined ? (worn()?.id ?? null) : selected;
  function quote() {
    const old = worn();
    const id = selectedId();
    const next = items.find((i) => i.id === id);
    const changed = (old?.id ?? null) !== id;
    const swap = changed && !!next?.equippedSpecies;
    const preview = previewEquip(items, species, slot, id);
    const before = total(species, items, level),
      after = total(species, preview, level);
    const used = items.filter((i) => !i.equippedSpecies).length;
    const room = equipmentRoomError(
      used,
      preview.filter((i) => !i.equippedSpecies).length - used,
    );
    const changes = stats.flatMap(([k, label]) =>
      before[k] === after[k]
        ? []
        : [
            `<span>${label} <b>${format(k, before[k])} → ${format(k, after[k])}</b> <small class="gear-change" data-gain="${after[k] > before[k]}">${after[k] > before[k] ? "+" : ""}${format(k, after[k] - before[k])}</small></span>`,
          ],
    );
    const transfers =
      swap && next
        ? `<p>From ${location(next)} to ${target}. ${old ? equipmentLabel(old) + " moves to " + location(next) + "." : "Its previous slot will be empty."}</p>`
        : "";
    const storage =
      changed && old && !next?.equippedSpecies
        ? `<p>${equipmentLabel(old)} moves to the bag.</p>`
        : "";
    const affected = new Set<Species>([species]);
    if (next?.equippedSpecies && isBattleSpecies(next.equippedSpecies))
      affected.add(next.equippedSpecies);
    const setChanges = [...affected]
      .flatMap((pet) => {
        const previous = equipmentOnPet(items, pet);
        const upcoming = equipmentOnPet(preview, pet);
        const sets = new Set([...previous, ...upcoming].map(({ set }) => set));
        return [...sets].flatMap((set) => {
          const from = previous.find((entry) => entry.set === set);
          const to = upcoming.find((entry) => entry.set === set);
          const beforeCount = from?.pieces.size ?? 0;
          const afterCount = to?.pieces.size ?? 0;
          if (beforeCount === afterCount) return [];
          const status = to?.active
            ? " · Activates"
            : from?.active
              ? " · Deactivates"
              : "";
          return [
            `<p>${SPECIES[pet].name} · ${set.name}: ${beforeCount}/3 → ${afterCount}/3${status}</p>`,
          ];
        });
      })
      .join("");
    const selectedSet = next && setInfo(next.itemCode);
    let title = `Select equipment for ${target}`;
    if (changed) {
      title = `${old ? equipmentLabel(old) : "Empty"} → ${next ? equipmentLabel(next) : "Empty"}`;
    } else if (old) {
      title = `Currently equipped · ${equipmentLabel(old)}`;
    }
    selection.innerHTML = `<b>${title}</b>${transfers}${storage}${room ? "<p>" + esc(room) + "</p>" : ""}`;
    const notes =
      changes.join("") +
      setChanges +
      (selectedSet ? `<p>${selectedSet}</p>` : "");
    deltas.innerHTML = notes;
    details.hidden = !notes;
    apply.textContent = swap ? "Swap" : old && !next ? "Unequip" : "Equip";
    apply.disabled = busy || stale || !!room || !changed;
    find<HTMLButtonElement>("[data-forge]").disabled =
      busy || stale || !(next || old);
    find<HTMLButtonElement>("[data-refresh]").hidden = !stale;
    const empty = find<HTMLButtonElement>("[data-empty]");
    empty.hidden = !old;
    empty.setAttribute("aria-pressed", String(!!old && selected === null));
  }
  function results() {
    const matches = items.filter(
      (i) =>
        i.name.toLowerCase().includes(input.value.trim().toLowerCase()) &&
        (filter.value === "all" ||
          (filter.value === "bag") === !i.equippedSpecies),
    );
    const size = 20;
    page = Math.min(page, Math.max(0, Math.ceil(matches.length / size) - 1));
    const start = page * size,
      visible = matches.slice(start, start + size);
    const current = worn()?.id;
    const id = selectedId();
    list.innerHTML =
      visible
        .map(
          (i) =>
            `<button class="gear-option" data-id="${esc(i.id)}" aria-pressed="${id === i.id}">
              <span class="gear-option-icon">${equipmentIcon(i.itemCode)}</span>
              <span class="gear-option-copy"><strong>${equipmentLabel(i)}</strong><span class="gear-option-stats">${bonusText(i)}</span></span>
              <span class="gear-option-location">${location(i)}${i.id === current ? '<small class="gear-current">Current</small>' : ""}</span>
            </button>`,
        )
        .join("") || "<p>No matching equipment.</p>";
    find("[data-count]").textContent = matches.length
      ? `${start + 1}–${start + visible.length} of ${matches.length}`
      : "0 items";
    const prev = find<HTMLButtonElement>("[data-prev]"),
      next = find<HTMLButtonElement>("[data-next]");
    prev.hidden = next.hidden = matches.length <= size;
    prev.disabled = !page;
    next.disabled = start + size >= matches.length;
    quote();
  }
  input.oninput = filter.onchange = () => {
    page = 0;
    results();
    list.scrollTop = 0;
  };
  async function refresh() {
    busy = true;
    quote();
    try {
      items = await access.list();
      if (typeof selected === "string" && !items.some((i) => i.id === selected))
        selected = undefined;
      stale = false;
      results();
    } catch (err) {
      stale = true;
      status.textContent = errorMessage(err);
    } finally {
      busy = false;
      quote();
      (stale ? find("[data-refresh]") : input).focus();
    }
  }
  dialog.oncancel = (e) => {
    if (busy) e.preventDefault();
  };
  dialog.onkeydown = (e) => e.stopPropagation();
  dialog.onclose = () => {
    dialog.remove();
    done(items, saved, stale);
  };
  dialog.onclick = async (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>("button");
    if (
      !button ||
      button.closest("dialog") !== dialog ||
      busy ||
      button.disabled
    )
      return;
    const d = button.dataset;
    if ("dismiss" in d) return dialog.close();
    status.textContent = "";
    if ("refresh" in d) return refresh();
    if ("forge" in d) {
      const id = selectedId() ?? worn()?.id;
      if (id) access.forge(dialog, id, () => void refresh());
      return;
    }
    if ("prev" in d || "next" in d) {
      page += "prev" in d ? -1 : 1;
      results();
      list.scrollTop = 0;
      return;
    }
    if (d.id || "empty" in d) {
      selected = d.id ?? null;
      for (const el of dialog.querySelectorAll<HTMLButtonElement>("[data-id]"))
        el.setAttribute("aria-pressed", String(el.dataset.id === selected));
      quote();
      return;
    }
    if (!("apply" in d)) return;
    busy = true;
    apply.disabled = true;
    status.textContent = "Saving equipment…";
    try {
      items = await access.equip(
        species,
        slot,
        items.find((i) => i.id === selectedId()),
        worn(),
      );
      saved = true;
      if (dialog.isConnected && dialog.open) playSfx("rewards/equip");
      dialog.close();
    } catch (err) {
      status.textContent = errorMessage(err);
      if (err instanceof ApiError && err.code === "EQUIPMENT_CHANGED") {
        await refresh();
      } else {
        // The quote is still visible for a retry after a transient failure.
        busy = false;
        quote();
        if (!apply.disabled) apply.focus();
      }
    } finally {
      busy = false;
      quote();
    }
  };
  results();
  dialog.showModal();
}
