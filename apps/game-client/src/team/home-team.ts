import { SPECIES, type Species } from "@gemora/game-core";
import { isBattleSpecies, type PetSpecies } from "@gemora/game-core/catalog";
import { errorMessage } from "../api/http";
import type { GearItem, Roster } from "../api/players";
import { escapeHtml as esc, type OpenHomeDialog } from "../home/home-services";
import {
  battleDetails,
  card,
  portrait,
  positions,
  rarity,
  statDetails,
  total,
  type OwnedPet,
} from "./pet-profile";
import { chooseEquipment, type GearAccess } from "./equipment-picker";
import { chooseLevel } from "./level-picker";
import {
  expToNext,
  maxPetLevel,
  type PreviewGrowth,
} from "./pet-growth-preview";
import "../app/collection-dialog.css";
import "./pet-builder.css";

interface PetActions {
  gear: GearAccess;
  saveTeam(team: Species[]): Promise<void>;
  growth?: PreviewGrowth;
  resume?: () => void;
  enemySpeed?: number;
  summon?: () => void;
}

/** Collection and profile have no draft. Only the formation screen owns pending
 * changes, including while a player inspects a pet before an encounter. */
export function showTeam(
  open: OpenHomeDialog,
  roster: Roster["pets"],
  actions: PetActions,
) {
  const saved = roster
    .filter((p) => p.slot !== null)
    .sort((a, b) => a.slot! - b.slot!)
    .map((p) => p.species)
    .filter(isBattleSpecies);
  open('<div class="pet-builder"></div>', (overlay, close, signal) => {
    const host = overlay.querySelector<HTMLElement>(".pet-builder")!;
    const frame = overlay.querySelector<HTMLElement>(".g-dialog")!;
    frame.classList.add("collection-dialog");
    let view: "collection" | "profile" | "team" = actions.resume
      ? "team"
      : "collection";
    let origin: "collection" | "team" = "collection";
    let selected: OwnedPet | undefined;
    let team = [...saved],
      pick: number | undefined;
    let gear: GearItem[] | undefined,
      bagLoaded = false,
      busy = false,
      notice = "";
    let discard: (() => void) | undefined;
    let scroll = 0,
      query = "",
      element = "",
      order = "team";
    const dirty = () => team.join() !== saved.join();
    const level = (p: OwnedPet) =>
      actions.growth?.state(p.species).level ?? p.level;
    const focus = (q: string) =>
      host.querySelector<HTMLElement>(q)?.focus({ preventScroll: true });
    const finish = () => {
      close();
      actions.resume?.();
    };
    const title = (name: string, sub = "") =>
      `<div><h2 id="g-dialog-title" tabindex="-1">${esc(name)}</h2>${sub ? "<small>" + esc(sub) + "</small>" : ""}</div>`;
    function collectionCards() {
      const rank = (s: PetSpecies) => {
        const i = saved.findIndex((t) => t === s);
        return i === -1 ? 3 : i;
      };
      const visible = roster.filter(
        (p) =>
          p.name.toLowerCase().includes(query.trim().toLowerCase()) &&
          (!element || p.element === element),
      );
      visible.sort(
        (a, b) =>
          (order === "team"
            ? rank(a.species) - rank(b.species)
            : order === "rarity"
              ? (rarity(b.species) ?? 0) - (rarity(a.species) ?? 0)
              : 0) ||
          level(b) - level(a) ||
          a.name.localeCompare(b.name),
      );
      return (
        visible.map((p) => card({ ...p, level: level(p) }, saved)).join("") ||
        (roster.length
          ? "<p>No matching dragons. <button data-clear>Clear filters</button></p>"
          : "<p>Your dragons will appear here after you obtain one.</p>")
      );
    }
    function collection() {
      const types = [...new Set(roster.map((p) => p.element))];
      return `<header class="pet-head collection-header">${title("Pets", roster.length === 1 ? "1 dragon owned" : roster.length + " dragons owned")}<div>${actions.summon ? "<button data-summon>Summon</button>" : ""}${saved.length ? '<button class="pet-primary" data-team>Edit team</button>' : ""}</div></header>
        ${
          roster.length > 4
            ? `<div class="pet-tools"><input type="search" aria-label="Search pets" placeholder="Search pets" value="${esc(query)}"><select aria-label="Element" data-element-filter><option value="">All elements</option>${types.map((t) => `<option ${t === element ? "selected" : ""}>${t}</option>`).join("")}</select><select aria-label="Sort pets" data-order>${[
                ["team", "Team first"],
                ["level", "Level"],
                ["rarity", "Rarity"],
              ]
                .map(
                  ([key, label]) =>
                    `<option value="${key}" ${order === key ? "selected" : ""}>${label}</option>`,
                )
                .join("")}</select></div>`
            : ""
        }
        <div class="pet-grid" data-collection>${collectionCards()}</div>`;
    }
    function profile(p: OwnedPet) {
      const species = p.species,
        tier = rarity(species),
        isBattle = isBattleSpecies(species);
      const g = actions.growth?.state(species);
      const currentLevel = g?.level ?? p.level;
      const maxed = currentLevel === maxPetLevel;
      const sub = [
        p.element,
        tier ? tier + "★" : "Starter",
        positions[team.findIndex((s) => s === species)],
      ]
        .filter(Boolean)
        .join(" · ");
      const growth =
        g && !maxed
          ? `<small>${g.level < g.cap ? g.exp + " / " + expToNext(g.level) + " EXP" : "Level cap reached"}</small>
        <progress aria-label="Pet experience" max="${expToNext(g.level)}" value="${g.level === g.cap ? expToNext(g.level) : g.exp}"></progress>
        <button data-level class="pet-primary" aria-haspopup="dialog">${g.level === g.cap ? "Ascend" : "Level Up"}</button>`
          : "";
      return `<header class="pet-head collection-header pet-profile-head"><button data-back>&larr; ${origin === "team" ? "Team" : "Pets"}</button>${title(p.name, sub)}</header>
        <div class="pet-detail"><section class="pet-identity" data-element="${p.element}"><div class="pet-stage"><img src="${portrait(species)}" alt=""></div><div class="pet-growth"><b>Level ${currentLevel}${maxed ? " · MAX" : ""}</b>${growth}</div></section>
        <div class="pet-panels">${isBattle ? (gear ? battleDetails(species, gear, currentLevel) : busy ? "<p>Loading stats and equipment…</p>" : "<button data-retry>Retry loading equipment</button>") : `${statDetails(species, [], currentLevel)}<section class="pet-section"><h3>Collection only</h3><p>Team and equipment slots unlock when this dragon is battle-ready.</p></section>`}</div></div>`;
    }
    function formation() {
      const eligible = roster.filter((p) => isBattleSpecies(p.species));
      const lead = roster.find((pet) => pet.species === team[0]);
      const spd =
        lead && gear ? total(lead.species, gear, level(lead)).speed : undefined;
      const enemy = actions.enemySpeed;
      return `<header class="pet-head collection-header"><button data-back>${actions.resume ? "Back to encounter" : "&larr; Pets"}</button>${title("Edit team")}</header>
        <div class="pet-slots formation">${positions.map((role, i) => `<button data-position="${i}" aria-pressed="${pick === i}" ${i > team.length ? "disabled" : ""}><small>${role}</small>${team[i] ? `<img src="${portrait(team[i])}" alt=""><b>${SPECIES[team[i]].name}</b>` : "<b>+ Add pet</b>"}</button>`).join("")}</div>
        ${enemy !== undefined && spd !== undefined ? `<p>Lead ${spd} SPD · Enemy ${enemy} SPD · ${spd === enemy ? "Speed tie" : spd > enemy ? "You move first" : "Enemy moves first"}</p>` : ""}
        ${!gear && !busy && enemy !== undefined ? "<button data-retry>Retry loading speed</button>" : ""}
        <div class="pet-subhead"><h3>${pick === undefined ? "Inspect a dragon" : "Choose pet for " + positions[pick]}</h3>${pick !== undefined ? `<div><button data-cancel>Cancel</button>${team[pick] && team.length > 1 ? "<button data-remove>Remove from team</button>" : ""}</div>` : ""}</div>
        <div class="pet-grid">${eligible.map((p) => card({ ...p, level: level(p) }, team)).join("")}</div>
        ${dirty() && !discard ? '<footer><button data-undo>Undo</button><button data-save class="pet-primary">Save team</button></footer>' : ""}`;
    }
    function draw() {
      host.innerHTML = `<fieldset ${busy ? "disabled" : ""}>${view === "profile" && selected ? profile(selected) : view === "team" ? formation() : collection()}
        ${discard ? "<footer><b>Discard team changes?</b><button data-keep>Keep editing</button><button data-discard>Discard changes</button></footer>" : ""}<p role="status">${esc(notice)}</p></fieldset>`;
    }
    function guard(next: () => void) {
      if (busy) return;
      if (!dirty()) return next();
      discard = next;
      draw();
      focus("[data-keep]");
    }
    function back() {
      if (view === "profile") {
        view = origin;
        notice = "";
        draw();
        frame.scrollTop = scroll;
        focus('[data-pick="' + selected?.species + '"]');
        return;
      }
      if (view === "team" && !actions.resume)
        return guard(() => {
          view = "collection";
          team = [...saved];
          pick = undefined;
          notice = "";
          draw();
          focus("[data-team]");
        });
      guard(finish);
    }
    // Intercept the shared lobby's close handler so Escape moves back exactly one level.
    overlay.addEventListener(
      "click",
      (e) => {
        if (
          e.target === overlay ||
          (e.target as Element).closest("[data-close]")
        ) {
          e.stopImmediatePropagation();
          guard(finish);
        }
      },
      { capture: true, signal },
    );
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Escape" || host.querySelector("dialog[open]")) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        if (busy) return;
        if (discard) {
          discard = undefined;
          draw();
          return;
        }
        back();
      },
      { capture: true, signal },
    );
    async function task(run: () => Promise<void>) {
      busy = true;
      notice = "";
      draw();
      try {
        await run();
      } catch (err) {
        notice = errorMessage(err);
      } finally {
        busy = false;
        if (!signal.aborted) draw();
      }
    }
    const loadWorn = () =>
      task(async () => {
        gear = await actions.gear.worn();
      });
    host.oninput = (e) => {
      if (view !== "collection" || !(e.target instanceof HTMLInputElement))
        return;
      query = e.target.value;
      host.querySelector("[data-collection]")!.innerHTML = collectionCards();
    };
    host.onchange = (e) => {
      if (view !== "collection" || !(e.target instanceof HTMLSelectElement))
        return;
      if (e.target.hasAttribute("data-order")) order = e.target.value;
      else element = e.target.value;
      host.querySelector("[data-collection]")!.innerHTML = collectionCards();
    };
    host.onclick = async (e) => {
      const el = (e.target as Element).closest<HTMLButtonElement>("button");
      if (
        !el ||
        !host.contains(el) ||
        el.closest("dialog") ||
        el.disabled ||
        busy
      )
        return;
      const d = el.dataset;
      notice = "";
      if (discard) {
        const next = discard;
        if (!("keep" in d || "discard" in d)) return;
        discard = undefined;
        if ("discard" in d) {
          team = [...saved];
          return next();
        }
      } else if ("back" in d) return back();
      else if ("retry" in d) return loadWorn();
      else if ("clear" in d) {
        query = "";
        element = "";
      } else if ("summon" in d) {
        close();
        return actions.summon?.();
      } else if ("team" in d) {
        view = "team";
        pick = undefined;
      } else if (d.position !== undefined) pick = Number(d.position);
      else if ("cancel" in d) pick = undefined;
      else if ("remove" in d && pick !== undefined) {
        team.splice(pick, 1);
        pick = undefined;
      } else if ("undo" in d) {
        team = [...saved];
        pick = undefined;
      } else if ("save" in d) {
        await task(async () => {
          await actions.saveTeam(team);
          saved.splice(0, saved.length, ...team);
          pick = undefined;
          if (actions.resume) return finish();
          view = "collection";
          notice = "Team saved.";
        });
        return;
      } else if (d.pick) {
        const p = roster.find((p) => p.species === d.pick)!;
        if (
          view === "team" &&
          pick !== undefined &&
          isBattleSpecies(p.species)
        ) {
          const i = team.indexOf(p.species);
          if (i < 0) team[pick] = p.species;
          else if (pick < team.length)
            [team[pick], team[i]] = [team[i], team[pick]];
          else team.push(...team.splice(i, 1));
          pick = undefined;
        } else {
          origin = view === "team" ? "team" : "collection";
          scroll = frame.scrollTop;
          selected = p;
          view = "profile";
          if (isBattleSpecies(p.species) && !gear) await loadWorn();
          else draw();
          frame.scrollTop = 0;
          focus("#g-dialog-title");
          return;
        }
      } else if (selected) {
        const pet = selected.species;
        if (d.slot !== undefined && isBattleSpecies(pet)) {
          const slot = Number(d.slot);
          if (!bagLoaded)
            await task(async () => {
              gear = await actions.gear.list();
              bagLoaded = true;
            });
          if (!gear || !bagLoaded || signal.aborted) return;
          chooseEquipment(
            host,
            pet,
            slot,
            level(selected),
            gear,
            actions.gear,
            (updated, savedItem, refreshNeeded) => {
              gear = updated;
              bagLoaded = !refreshNeeded;
              notice = savedItem ? "Equipment saved." : "";
              draw();
              focus('[data-slot="' + slot + '"]');
            },
          );
          return;
        }
        if ("level" in d && actions.growth) {
          chooseLevel(host, pet, gear ?? [], actions.growth, () => {
            draw();
            focus("[data-level]");
          });
          return;
        }
      }
      draw();
    };
    if (actions.resume) void loadWorn();
    else draw();
  });
}
