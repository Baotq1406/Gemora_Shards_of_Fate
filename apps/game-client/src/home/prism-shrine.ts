import { portrait } from "../team/pet-profile";
import { petCatalog } from "@gemora/game-core/catalog";
import {
  eggsPerSummon,
  shrineEquipment,
  shrinePool,
  shrineRates,
  shrineRules,
  shrineTierTickets,
} from "@gemora/game-core/economy";
import type { OpenHomeDialog } from "./home-services";
import { ApiError, errorMessage } from "../api/http";
import { escapeHtml } from "./home-services";
import { equipmentIcon } from "../team/pet-equipment";
import { homeMotionEnabled } from "./home-animation";
import markup from "./prism-shrine.html?raw";
import "./prism-shrine.css";
import "./shrine-intro.css";
import { mountShrineReveal } from "./shrine-reveal";
import { itemName, mountSummonHistory, rewardName } from "./shrine-history";
import type { ShrineSummons } from "./shrine-summons";
import type { SummonPull } from "../api/players";

const tiers = [3, 4, 5] as const;
const summonPets = tiers.flatMap((stars) =>
  shrinePool[stars].map((id) => ({ id, stars })),
);
type SummonPet = (typeof summonPets)[number]["id"];
export interface ShrineGallery {
  pet: SummonPet;
}
const back = '<button data-action="back">Back to shrine</button>';
const rotationDelayMs = 5500;
function ratesPanel(fiveWithin: number) {
  const rows = ([5, 4, 3] as const)
    .map((stars) => {
      const { dragon, equipment } = shrineRates[stars];
      return `<tr><th scope="row" data-tier="${stars}">${stars}★</th><td>${dragon}%</td><td>${equipment}%</td><td>${shrineTierTickets(stars) / 10}%</td></tr>`;
    })
    .join("");
  const pools = ([5, 4, 3] as const)
    .map((stars) => {
      const dragons = shrinePool[stars];
      const items = shrineEquipment[stars];
      return (
        `<li><b>${stars}★ dragons · ${shrineRates[stars].dragon / dragons.length}% each</b><br>${dragons.map((id) => petCatalog[id].name).join(", ")}</li>` +
        (items.length
          ? `<li><b>${stars}★ items · ${shrineRates[stars].equipment / items.length}% each</b><br>${items.map(itemName).join(", ")}</li>`
          : "")
      );
    })
    .join("");
  return (
    `<div class="shrine-rates"><table><caption>Base chance per summon</caption><thead><tr><th scope="col">Rarity</th><th scope="col">Dragon</th><th scope="col">Items</th><th scope="col">Total</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="shrine-guarantees"><p><b>Within ${shrineRules.fourWithin} pulls</b>A 4★ or higher dragon or item.</p><p><b>Within ${fiveWithin} pulls</b>A guaranteed 5★ dragon.</p></div>
  <p>Single and ten-pulls share both counters. Any 4★ or higher reward resets the 10-pull counter. A 5★ item advances the dragon counter. A 5★ dragon resets both.</p>
  <details><summary>Individual reward chances</summary><ul>${pools}</ul></details></div>` +
    back
  );
}

// Replaying an animation only uses the returned batch. A draw always goes through its source.
export function showShrine(
  open: OpenHomeDialog,
  links: {
    gold: () => number;
    eggs: () => number;
    tickets: () => number;
    summons: ShrineSummons;
    forge: () => void;
    exchange: (resume: () => void) => void;
    back?: { label: string; open: () => void };
  },
  view: ShrineGallery,
) {
  open(markup, (overlay, close, signal) => {
    const el = <T extends HTMLElement = HTMLElement>(s: string) =>
      overlay.querySelector<T>(s)!;
    const shop = el(".shop"),
      detail = el(".shrine-detail");
    const { summons } = links;
    const account = summons.mode === "account";
    const portal = el(".portal");
    const rotation = el<HTMLButtonElement>(".rotation-toggle");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    let rotationTimer: number | undefined;
    let reveal: AbortController | undefined;
    let paused = false;
    let drawing = false;
    let gesture: { id: number; x: number; y: number } | undefined;
    let slide: Animation | undefined;
    let selected = view.pet,
      last: SummonPull[] = [];
    let returnTo = "rates";
    const motion = () => homeMotionEnabled() && !reducedMotion.matches;
    function stopRotation() {
      window.clearTimeout(rotationTimer);
    }
    function panel(title: string, body: string) {
      reveal?.abort();
      stopRotation();
      shop.hidden = true;
      detail.hidden = false;
      detail.innerHTML = `<h2 id="shrine-detail-title" tabindex="-1">${title}</h2>${body}`;
      el(".g-dialog").setAttribute("aria-labelledby", "shrine-detail-title");
      el("#shrine-detail-title").focus();
      detail.scrollTop = 0;
    }
    function playSummonIntro() {
      if (!motion()) return showRewards();
      // The cue represents the highest rarity in the saved batch, including equipment.
      const tier = Math.max(...last.map((reward) => reward.stars));
      panel(
        "Prism Shrine",
        `<div class="shrine-intro" data-tier="${tier}">
        <div class="shrine-intro-scene" aria-hidden="true">
          <div class="shrine-intro-orbit"><i></i><i></i><i></i></div>
          <div class="shrine-intro-pillar"></div>
        </div>
        <img class="shrine-intro-emblem" src="/art/home/dragon-ritual-crest.webp" alt="">
        <div class="shrine-intro-motes" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="shrine-intro-bloom" aria-hidden="true"></div>
        <button type="button" aria-label="Skip summon intro">Skip intro</button>
      </div>`,
      );
      reveal = new AbortController();
      const lifetime = reveal.signal;
      const finish = () => {
        if (!lifetime.aborted) showRewards();
      };
      const syncMotion = () => {
        if (!motion()) finish();
      };
      el(".shrine-intro button").addEventListener("click", finish, {
        signal: lifetime,
      });
      reducedMotion.addEventListener("change", syncMotion, {
        signal: lifetime,
      });
      window.addEventListener("gemora-home-motion", syncMotion, {
        signal: lifetime,
      });
      // The landscape track spans the entire shot. Skip and dialog teardown retire its callback.
      const track = el(".shrine-intro-scene").getAnimations()[0];
      if (track) void track.finished.then(finish, finish);
      else finish();
    }
    function showRewards() {
      const cards = last.map((reward) => {
        const { species, stars } = reward;
        return {
          name: escapeHtml(rewardName(reward)),
          stars,
          dragon: Boolean(species),
          art: species
            ? `<img src="${portrait(species)}" alt="">`
            : equipmentIcon(reward.itemCode ?? undefined),
          note: species
            ? reward.duplicate
              ? `<i class="shrine-dragon-seal" aria-hidden="true"></i>+${reward.shardsGranted} Dragon Seals`
              : "New"
            : "Equipment",
        };
      });
      panel(account ? "Summon results" : "Summon preview", "");
      reveal = new AbortController();
      mountShrineReveal(detail, cards, motion, reducedMotion, reveal.signal);
    }
    function choose(id: SummonPet, direction = 0, automatic = false) {
      selected = id;
      view.pet = id;
      const { stars } = summonPets.find((entry) => entry.id === id)!;
      const img = el<HTMLImageElement>(".hero-pet"),
        pet = petCatalog[id];
      shop.dataset.element = pet.element;
      el(".identity").setAttribute("aria-live", automatic ? "off" : "polite");
      img.src = portrait(id);
      img.alt = pet.name;
      el("#pet-name").textContent = pet.name;
      el("#element").textContent = pet.element;
      const rating = el(".identity .stars");
      rating.textContent = "★".repeat(stars);
      rating.setAttribute("aria-label", `${stars} stars`);
      slide?.cancel();
      if (direction && motion()) {
        slide = img.animate(
          [
            { opacity: 0.3, translate: `${direction * 24}px` },
            { opacity: 1, translate: "0px" },
          ],
          { duration: 320, easing: "ease-out" },
        );
      }
    }
    function step(direction: -1 | 1, automatic = false) {
      const index = summonPets.findIndex(({ id }) => id === selected);
      const next = (index + direction + summonPets.length) % summonPets.length;
      choose(summonPets[next].id, direction, automatic);
      scheduleRotation();
    }
    function scheduleRotation() {
      stopRotation();
      rotation.hidden = !motion();
      portal.dataset.motion = rotation.hidden ? "off" : "on";
      if (
        signal.aborted ||
        paused ||
        rotation.hidden ||
        shop.hidden ||
        document.hidden
      )
        return;
      rotationTimer = window.setTimeout(() => {
        // Wait while a player is inspecting a portrait or using the controls.
        const inspecting =
          gesture ||
          (matchMedia("(hover: hover)").matches && portal.matches(":hover")) ||
          portal.querySelector(":focus-visible");
        if (!motion() || document.hidden || shop.hidden || inspecting)
          scheduleRotation();
        else step(1, true);
      }, rotationDelayMs);
    }
    signal.addEventListener(
      "abort",
      () => {
        stopRotation();
        slide?.cancel();
        reveal?.abort();
      },
      { once: true },
    );
    document.addEventListener("visibilitychange", scheduleRotation, { signal });
    reducedMotion.addEventListener("change", scheduleRotation, { signal });
    window.addEventListener("gemora-home-motion", scheduleRotation, { signal });
    portal.addEventListener("pointerdown", (event) => {
      if (
        !event.isPrimary ||
        event.button !== 0 ||
        (event.target as Element).closest("button")
      )
        return;
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
      portal.setPointerCapture(event.pointerId);
      stopRotation();
    });
    portal.addEventListener("pointerup", (event) => {
      if (gesture?.id !== event.pointerId) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      gesture = undefined;
      if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        step(dx < 0 ? 1 : -1);
      } else scheduleRotation();
    });
    portal.addEventListener("lostpointercapture", () => {
      if (!gesture) return;
      gesture = undefined;
      scheduleRotation();
    });
    portal.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      step(event.key === "ArrowRight" ? 1 : -1);
    });
    function refreshDock() {
      const pity = summons.guarantee();
      const four = shrineRules.fourWithin - (pity?.pullsSince4Plus ?? 0);
      const five =
        (pity?.fiveWithin ?? shrineRules.fiveWithin) - (pity?.pullsSince5 ?? 0);
      const pending = summons.pending?.();
      const tickets = links.tickets();
      el(".meters").innerHTML =
        `<span><b>4★+</b> ${four} ${four === 1 ? "pull" : "pulls"}</span><span><b>5★</b> ${five} ${five === 1 ? "pull" : "pulls"}</span>`;
      el("#balance").textContent = String(links.eggs());
      el("[data-gold]").textContent = String(links.gold());
      for (const count of [1, 10] as const) {
        const button = el<HTMLButtonElement>(
          `[data-action="${count === 1 ? "one" : "ten"}"]`,
        );
        const resume = pending?.count === count;
        const payment = resume
          ? (pending.payment ?? "eggs")
          : tickets >= count
            ? "tickets"
            : "eggs";
        button.dataset.resumeKey = resume ? pending.key : "";
        button.dataset.payment = payment;
        button.disabled = drawing || (!!pending && !resume);
        button.querySelector("strong")!.textContent =
          `${resume ? "Resume" : payment === "tickets" ? "Free" : "Summon"} x${count}`;
        const cost = button.querySelector<HTMLElement>("[data-cost]")!;
        cost.textContent = String(count * eggsPerSummon);
        cost.parentElement!.hidden = resume || payment === "tickets";
      }
      const hint = el(".hint");
      if (drawing) hint.textContent = "Summoning…";
      else if (pending)
        hint.textContent = `Resume your last x${pending.count} summon to recover its result.`;
      else if (tickets)
        hint.textContent = `${tickets} free summon ${tickets === 1 ? "ticket" : "tickets"} available.`;
      else if (account) hint.textContent = "Summons spend Rainbow Gacha Eggs.";
      else
        hint.innerHTML =
          'Free preview · <a href="/home">Open your account to save summons</a>';
    }
    refreshDock();
    choose(view.pet);
    scheduleRotation();
    if (links.back) {
      el(".more").insertAdjacentHTML(
        "beforeend",
        `<button class="text-btn" data-action="return">${links.back.label}</button>`,
      );
    }
    overlay.addEventListener("click", async (event) => {
      const b = (event.target as Element).closest<HTMLButtonElement>("button");
      if (!b || drawing) return;
      switch (b.dataset.action) {
        case "previous-pet":
          step(-1);
          break;
        case "next-pet":
          step(1);
          break;
        case "rotation":
          paused = !paused;
          rotation.textContent = paused ? "Play" : "Pause";
          rotation.setAttribute(
            "aria-label",
            paused ? "Resume pet slideshow" : "Pause pet slideshow",
          );
          scheduleRotation();
          break;
        case "one":
        case "ten": {
          const count = b.dataset.action === "one" ? 1 : 10;
          const resumeKey = b.dataset.resumeKey;
          const payment = b.dataset.payment === "tickets" ? "tickets" : "eggs";
          returnTo = b.dataset.action;
          drawing = true;
          refreshDock();
          try {
            last = (await summons.draw(count, signal, resumeKey, payment))
              .pulls;
          } catch (error) {
            if (signal.aborted) return;
            const code = error instanceof ApiError ? error.code : undefined;
            const full = code === "EQUIPMENT_BAG_FULL";
            const message =
              code === "INSUFFICIENT_ITEMS"
                ? payment === "tickets"
                  ? `Free x${count} requires ${count} Prism Summon Tickets.`
                  : `Summon x${count} requires ${count * eggsPerSummon} Rainbow Gacha Eggs.`
                : errorMessage(error);
            panel(
              full ? "Equipment bag full" : "Summon unavailable",
              `<p>${escapeHtml(message)}</p>${full ? '<button data-action="forge">Go to Forge</button>' : ""}${back}`,
            );
            return;
          } finally {
            drawing = false;
            if (!signal.aborted) refreshDock();
          }
          if (!signal.aborted) playSummonIntro();
          break;
        }
        case "forge":
          close();
          links.forge();
          break;
        case "replay":
          playSummonIntro();
          break;

        case "back":
          reveal?.abort();
          detail.replaceChildren();
          detail.hidden = true;
          shop.hidden = false;
          el(".g-dialog").setAttribute("aria-labelledby", "g-dialog-title");
          el(`[data-action="${returnTo}"]`).focus();
          scheduleRotation();
          break;
        case "history":
          returnTo = "history";
          panel(account ? "Summon history" : "Preview history", "");
          mountSummonHistory(detail, summons.history);
          break;
        case "rates":
          returnTo = "rates";
          panel(
            "Summon rates",
            ratesPanel(
              summons.guarantee()?.fiveWithin ?? shrineRules.fiveWithin,
            ),
          );
          break;
        case "exchange":
          close();
          links.exchange(() => showShrine(open, links, view));
          break;
        case "return":
          close();
          links.back?.open();
          break;
      }
    });
  });
}
