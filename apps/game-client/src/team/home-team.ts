import { equipmentRoomError } from "@gemora/game-core/economy";
import { combatStats, SPECIES, type Species } from "@gemora/game-core";
import { isBattleSpecies } from "@gemora/game-core/catalog";
import type { GearItem, Roster } from "../api/players";
import { errorMessage } from "../api/http";
import {
  bonusText,
  equipmentIcon,
  previewEquip,
  stats,
  format,
} from "./pet-equipment";
import { escapeHtml as esc, type OpenHomeDialog } from "../home/home-services";
import "./pet-builder.css";

const positions = ["Lead", "Reserve 1", "Reserve 2"];
export function showTeam(
  open: OpenHomeDialog,
  pets: Roster["pets"],
  list: () => Promise<GearItem[]>,
  save: (
    team: Species[],
    items: GearItem[],
    original: GearItem[],
  ) => Promise<void>,
  resume?: () => void,
  enemySpeed?: number,
  listWorn?: () => Promise<GearItem[]>,
  summon?: () => void,
) {
  const eligible = pets.flatMap((p) =>
    isBattleSpecies(p.species) ? [p.species] : [],
  );
  const savedTeam = pets
    .filter((p) => p.slot)
    .sort((a, b) => a.slot! - b.slot!)
    .map((p) => p.species)
    .filter(isBattleSpecies);
  open(
    '<h2 id="g-dialog-title">Pets</h2><div class="pet-builder"><p role="status">Loading pets…</p></div>',
    async (overlay, close) => {
      const host = overlay.querySelector<HTMLElement>(".pet-builder")!;
      const summonButton = document.createElement("button");
      if (summon) {
        summonButton.className = "g-text-button";
        summonButton.textContent = "Summon";
        host.before(summonButton);
        summonButton.onclick = () => {
          close();
          summon();
        };
      }
      const finish = () => {
        close();
        resume?.();
      };
      let original: GearItem[];
      try {
        original = await (listWorn ?? list)();
      } catch (e) {
        host.textContent = errorMessage(e);
        return;
      }
      if (!overlay.isConnected) return;
      let bagLoaded = !listWorn;
      let items = original,
        team = [...savedTeam],
        pet = team[0] ?? eligible[0],
        pick: number | null = null,
        confirm = false,
        busy = false,
        message = "";
      const dirty = () =>
        team.join() !== savedTeam.join() ||
        items.some(
          (x, i) =>
            x.equipSlot !== original[i].equipSlot ||
            x.equippedSpecies !== original[i].equippedSpecies,
        );
      const total = (s: Species, data: GearItem[]) =>
        combatStats(
          s,
          data.filter((x) => x.equippedSpecies === s).map((x) => x.bonus),
        );
      const worn = (n: number) =>
        items.find((x) => x.equippedSpecies === pet && x.equipSlot === n);
      const leave = () => {
        if (busy) return;
        if (!dirty()) return finish();
        confirm = true;
        draw();
        host.querySelector<HTMLButtonElement>("[data-keep]")?.focus();
      };
      overlay.addEventListener(
        "click",
        (e) => {
          if (
            e.target === overlay ||
            (e.target as Element).closest("[data-close]")
          ) {
            e.stopImmediatePropagation();
            leave();
          }
        },
        true,
      );
      const escapeGuard = (e: KeyboardEvent) => {
        if (e.key === "Escape" && !host.querySelector("dialog[open]")) {
          e.stopImmediatePropagation();
          leave();
        }
      };
      document.addEventListener("keydown", escapeGuard, true);
      const observer = new MutationObserver(() => {
        if (!overlay.isConnected) {
          observer.disconnect();
          document.removeEventListener("keydown", escapeGuard, true);
        }
      });
      observer.observe(document.body, { childList: true });
      function draw() {
        summonButton.disabled = busy || dirty();
        if (!pet) {
          host.textContent = "No battle-ready pets.";
          return;
        }
        const base = total(pet, original),
          current = total(pet, items),
          spd = team[0] ? total(team[0], items).speed : 0;
        const changes = items.flatMap((x, i) =>
          x.equipSlot !== original[i].equipSlot ||
          x.equippedSpecies !== original[i].equippedSpecies
            ? [`${esc(x.name)} · ${locationOf(original[i])} → ${locationOf(x)}`]
            : [],
        );
        host.innerHTML = `<fieldset ${busy ? "disabled" : ""}><div class="kit-slots">${positions.map((v, i) => `<button data-position="${i}" aria-pressed="${pick === i}" ${i > team.length ? "disabled" : ""}><small>${v}</small><b>${team[i] ? SPECIES[team[i]].name : "+ Add pet"}</b></button>`).join("")}</div>
      ${enemySpeed !== undefined ? `<p>Lead ${spd} SPD · Enemy ${enemySpeed} SPD · ${spd === enemySpeed ? "Speed tie" : spd > enemySpeed ? "You move first" : "Enemy moves first"}</p>` : ""}
      <div class="build-columns"><section><h3>${pick === null ? "Collection" : "Choose pet for " + positions[pick]}</h3>${pets.map((p) => `<button class="build-pet" data-pick="${p.species}" aria-pressed="${pet === p.species}" ${!isBattleSpecies(p.species) ? "disabled" : ""}><b>${esc(p.name)}</b><small>${esc(p.element)} · Lv. ${p.level} · ${!isBattleSpecies(p.species) ? "Collection only" : (positions[team.indexOf(p.species)] ?? "Off team")}</small></button>`).join("")}${pick !== null ? `<button data-cancel>Cancel selection</button>${team.length > 1 && team[pick] ? "<button data-remove>Remove from team</button>" : ""}` : ""}</section>
      <section><h3>${SPECIES[pet].name} <small>· ${SPECIES[pet].element}</small></h3><h4>Equipment</h4><div class="kit-slots">${[1, 2, 3].map((n) => `<button data-slot="${n}" aria-haspopup="dialog"><small>Slot ${n}</small><b>${equipmentIcon(worn(n)?.itemCode)}${esc(worn(n)?.name ?? "+ Equip")}${worn(n)?.level ? " +" + worn(n)!.level : ""}</b></button>`).join("")}</div>
      <h4>Stats</h4><div class="pet-stats">${stats.map(([k, label]) => `<span>${label}<b>${format(k, base[k])}${base[k] !== current[k] ? " → " + format(k, current[k]) : ""}</b></span>`).join("")}</div></section></div>
      ${changes.length ? `<small>${changes.join("<br>")}</small>` : ""}<p role="status">${esc(message)}</p><footer>${confirm ? "<b>Discard changes?</b><button data-keep>Keep editing</button><button data-discard>Discard changes</button>" : `<button data-undo ${dirty() ? "" : "disabled"}>Undo changes</button>${resume && !dirty() ? "<button data-return>Back to encounter</button>" : ""}<button data-save class="g-primary" ${dirty() && team.length ? "" : "disabled"}>Save changes</button>`}</footer></fieldset>`;
      }
      function locationOf(x: GearItem) {
        return x.equippedSpecies && isBattleSpecies(x.equippedSpecies)
          ? SPECIES[x.equippedSpecies].name + " / " + x.equipSlot
          : "Bag";
      }
      function openEquipment(slot: number) {
        const picker = document.createElement("dialog");
        picker.className = "gear-picker";
        picker.setAttribute("aria-labelledby", "gear-title");
        picker.innerHTML = `<header><div><small>${SPECIES[pet].name} · Slot ${slot}</small><h3 id="gear-title">Choose equipment</h3></div><button data-dismiss aria-label="Close equipment">×</button></header>
          <div class="gear-tools"><label>Search<input autofocus type="search" placeholder="Item name" /></label><label>Location<select><option value="all">All items</option><option value="bag">In bag</option><option value="worn">Equipped</option></select></label></div>
          <small data-count aria-live="polite"></small><div class="gear-results"></div><div class="gear-controls"><button data-prev>Previous</button><button data-next>Next</button>${worn(slot) ? "<button data-empty>Unequip</button>" : ""}</div>`;
        host.append(picker);
        const input = picker.querySelector("input")!,
          filter = picker.querySelector("select")!,
          results = picker.querySelector<HTMLElement>(".gear-results")!;
        let page = 0;
        const pageSize = 20;
        function renderItems() {
          const query = input.value.trim().toLowerCase();
          const matches = items.filter(
            (x) =>
              x.name.toLowerCase().includes(query) &&
              (filter.value === "all" ||
                (filter.value === "bag") === !x.equippedSpecies),
          );
          const start = page * pageSize;
          const visible = matches.slice(start, start + pageSize);
          results.innerHTML =
            visible
              .map(
                (x) =>
                  `<button data-id="${esc(x.id)}"><strong>${equipmentIcon(x.itemCode)}${esc(x.name)}${x.level ? " +" + x.level : ""}</strong><span>${bonusText(x)}</span><small>${locationOf(x)}${worn(slot)?.id === x.id ? " · Current" : ""}</small></button>`,
              )
              .join("") || "<p>No matching equipment.</p>";
          picker.querySelector("[data-count]")!.textContent = matches.length
            ? `${start + 1}–${start + visible.length} of ${matches.length}`
            : "0 items";
          const prev = picker.querySelector<HTMLButtonElement>("[data-prev]")!,
            next = picker.querySelector<HTMLButtonElement>("[data-next]")!;
          prev.hidden = next.hidden = matches.length <= pageSize;
          prev.disabled = page === 0;
          next.disabled = start + pageSize >= matches.length;
          results.scrollTop = 0;
        }
        input.oninput = filter.onchange = () => {
          page = 0;
          renderItems();
        };
        picker.onkeydown = (e) => e.stopPropagation();
        picker.onclose = () => {
          picker.remove();
          draw();
          host
            .querySelector<HTMLButtonElement>('[data-slot="' + slot + '"]')
            ?.focus();
        };
        picker.onclick = (e) => {
          e.stopPropagation();
          const button = (e.target as Element).closest("button");
          if (!button) {
            if (e.target === picker) {
              const r = picker.getBoundingClientRect();
              if (
                e.clientX < r.left ||
                e.clientX > r.right ||
                e.clientY < r.top ||
                e.clientY > r.bottom
              )
                picker.close();
            }
            return;
          }
          const d = button.dataset;
          if ("prev" in d || "next" in d) {
            page += "prev" in d ? -1 : 1;
            renderItems();
            return;
          }
          if (d.id || "empty" in d) {
            const next = previewEquip(items, pet, slot, d.id ?? null);
            const used = items.filter((item) => !item.equippedSpecies).length;
            message = equipmentRoomError(
              used,
              next.filter((item) => !item.equippedSpecies).length - used,
            );
            if (!message) items = next;
          }
          picker.close();
        };
        renderItems();
        picker.showModal();
      }
      host.onclick = async (e) => {
        const el = (e.target as Element).closest<HTMLButtonElement>("button");
        if (!el || el.disabled || busy) return;
        const d = el.dataset;
        message = "";
        if (confirm) {
          if ("discard" in d) return finish();
          if (!("keep" in d)) return;
          confirm = false;
        } else if ("return" in d) return finish();
        else if (d.position !== undefined) {
          pick = Number(d.position);
          if (team[pick]) pet = team[pick];
        } else if (d.pick && isBattleSpecies(d.pick)) {
          pet = d.pick;
          if (pick !== null) {
            const idx = team.indexOf(pet);
            if (idx >= 0) {
              if (pick < team.length)
                [team[pick], team[idx]] = [team[idx], team[pick]];
              else team.push(...team.splice(idx, 1));
            } else team[pick] = pet;
            pick = null;
          }
        } else if ("remove" in d && pick !== null) {
          team.splice(pick, 1);
          pick = null;
        } else if ("cancel" in d) pick = null;
        else if (d.slot !== undefined) {
          pick = null;
          if (!bagLoaded) {
            // The builder needs worn bonuses; fetch bag items once, on the first slot edit.
            busy = true;
            message = "Loading equipment.";
            draw();
            try {
              const all = await list();
              if (!overlay.isConnected) return;
              items = original = all;
              bagLoaded = true;
              message = "";
            } catch (err) {
              message = errorMessage(err);
            } finally {
              busy = false;
            }
            draw();
            if (!bagLoaded) return;
          }
          openEquipment(Number(d.slot));
          return;
        } else if ("undo" in d) {
          team = [...savedTeam];
          items = original;
          pick = null;
        } else if ("save" in d) {
          busy = true;
          draw();
          try {
            await save(team, items, original);
            savedTeam.splice(0, savedTeam.length, ...team);
            original = items;
            if (resume) return finish();
            message = "Changes saved.";
          } catch (err) {
            message = errorMessage(err);
          } finally {
            busy = false;
          }
        }
        draw();
        if (el.dataset.pick)
          host
            .querySelector<HTMLButtonElement>(
              '[data-pick="' + el.dataset.pick + '"]',
            )
            ?.focus();
      };
      draw();
    },
  );
}
