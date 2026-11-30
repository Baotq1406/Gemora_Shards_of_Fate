import { bindIslandBridges } from "../home/island-bridges";
import {
  bindHomeAnimation,
  homeMotionEnabled,
  setHomeMotion,
} from "../home/home-animation";
import { companionPets } from "../team/companion-pets";
import type { PlayerIdentity } from "@gemora/shared-types";
import { ApiError, errorMessage } from "../api/http";
import "./player-screen.css";
import "./theme.css";
import "../onboarding/onboarding-frame.css";
import "../home/home-landmarks.css";
import "../campaign/map-header.css";
import { showFacility, type FacilityState } from "../home/home-facilities";
import {
  escapeHtml as escape,
  showExchange,
  showMail,
} from "../home/home-services";
import { previewTeam, savePreviewTeam } from "../campaign/woods-demo";
import { demoEquipment } from "../team/pet-equipment";
import { showTeam } from "../team/home-team";
import {
  bindCampaign,
  campaignMarkup,
  type CampaignState,
} from "../campaign/campaign";

type Screen = "create-player" | "home" | "campaign";
import { svg, type SymbolName } from "./icons";
import { avatars } from "../onboarding/avatars";
import { createPlayerMarkup } from "../onboarding/create-player";
import { elementGuideMarkup } from "../guide/element-guide";
import { players, type Economy, type Roster } from "../api/players";
import { petCatalog, type PetSpecies } from "@gemora/game-core/catalog";
export interface PlayerUIOptions {
  roster?: Roster;
  economy?: Economy;
  updateHome: (roster: Roster, economy?: Economy) => void;
  justCreated?: boolean;
  player: PlayerIdentity | null;
  create: (name: string, avatar: string) => Promise<void>;
  avatar: (key: string) => Promise<PlayerIdentity>;
  account: () => void;
  signOut: (button: HTMLButtonElement, status: HTMLElement) => Promise<void>;
}
const avatarKeys = ["crystal-dragon", "moon", "sun", "leaf", "crystal"];
export function startPlayerScreen(
  initial: Screen,
  live?: PlayerUIOptions,
): () => void {
  const root = document.querySelector<HTMLDivElement>("#app")!;
  document.documentElement.lang = "en";
  document.body.classList.add("gemora-preview");
  let screen = initial;
  let avatarIndex = Math.max(
    0,
    avatarKeys.indexOf(live?.player?.avatarKey || "crystal-dragon"),
  );
  let playerName = live?.player?.playerName || "";
  let disposed = false;
  let busy = false;
  let closeDialog: (() => void) | undefined;
  let hintIndex = 0;
  let disposeCampaign: (() => void) | undefined;
  let homeScroll = 0;
  if (
    initial === "home" &&
    new URL(document.referrer || location.href).pathname === "/practice"
  ) {
    try {
      const previous = JSON.parse(
        sessionStorage.getItem("gemora.practiceHome") || "null",
      );
      if (
        previous?.url === location.pathname + location.search &&
        Number.isFinite(previous.scroll)
      )
        homeScroll = previous.scroll;
      sessionStorage.removeItem("gemora.practiceHome");
    } catch {
      /* Use the first island on a fresh visit. */
    }
  }
  let disposeHome: (() => void) | undefined;
  const campaignState: CampaignState = {
    selected: live?.roster?.openingCleared ?? 3,
    roster: live?.roster,
  };
  let roster = live?.roster;
  let economy = live?.economy;
  let mailHasUpdates = false;
  let badgeRequest = 0;
  let savingHome = false;
  let economyNeedsRefresh = false;
  const demoGear = demoEquipment();
  let demoTeam: PetSpecies[] = live ? [] : previewTeam();
  const exchangeKeys = new Map<PetSpecies, string>();

  function acceptHome(nextRoster: Roster, nextEconomy?: Economy) {
    if (disposed) return;
    roster = campaignState.roster = nextRoster;
    if (nextEconomy) economy = nextEconomy;
    live?.updateHome(nextRoster, nextEconomy);
  }

  function refreshMailBadge() {
    if (!live || disposed) return;
    const request = ++badgeRequest;
    void players
      .mailStatus()
      .then(({ hasUpdates }) => {
        if (disposed || request !== badgeRequest) return;
        mailHasUpdates = hasUpdates;
        const button = root.querySelector('[data-info="Mail"]');
        button?.setAttribute(
          "aria-label",
          hasUpdates ? "Mail, updates available" : "Mail",
        );
        const badge = button?.querySelector<HTMLElement>(".h-mail-dot");
        if (badge) badge.hidden = !hasUpdates;
      })
      .catch(() => {});
  }

  async function updateEconomy(action: () => Promise<unknown>) {
    if (savingHome)
      throw new ApiError(
        409,
        "Another update is in progress. Try again in a moment.",
      );
    savingHome = true;
    economyNeedsRefresh = true;
    try {
      await action();
      if (!disposed) {
        const snapshot = await players.home();
        acceptHome(snapshot.roster, snapshot.economy);
        economyNeedsRefresh = false;
      }
    } finally {
      savingHome = false;
    }
  }

  function change(next: Screen): void {
    closeDialog?.();
    screen = next;
    const url = new URL(location.href);
    if (live) {
      url.pathname = "/" + screen;
      url.search = "";
    } else url.searchParams.set("preview", screen);
    url.searchParams.delete("realm");
    if (next === "campaign" && campaignState.realm) {
      url.searchParams.set("realm", campaignState.realm);
    }
    history.pushState(null, "", url);
    render();
  }

  function restoreScreen(): void {
    const target = live
      ? location.pathname.slice(1)
      : new URLSearchParams(location.search).get("preview");
    if (live && !live.player) return;
    if (
      target === "home" ||
      target === "campaign" ||
      (!live && target === "create-player")
    ) {
      closeDialog?.();
      screen = target;
      render();
    }
  }

  function previewNav(): string {
    if (live) return "";
    return `<div class="g-preview-bar"><span><i></i> UI PREVIEW</span><nav aria-label="Preview screen"><button data-screen="create-player" aria-pressed="${screen === "create-player"}">Create player</button><button data-screen="home" aria-pressed="${screen === "home"}">Home</button></nav><a href="/">Back to sign in ${svg("arrow")}</a></div>`;
  }
  function brand(extraClass = ""): string {
    return `<a class="g-brand${extraClass}" href="${live ? "/home" : "?preview=home"}" aria-label="Gemora home">${svg("gem")}<span>GEMORA<small>SHARDS OF FATE</small></span></a>`;
  }
  function portrait(index = avatarIndex): string {
    const avatar = avatars[index];
    return `<span class="g-avatar-circle ${avatar.color}">${avatar.image ? `<img src="${avatar.image}" alt="">` : svg(avatar.key)}</span>`;
  }
  function avatarButton(): string {
    return `<button type="button" class="g-avatar-edit" data-change-avatar aria-label="Change avatar" aria-haspopup="dialog">${portrait()}<span class="g-edit-badge">${svg("edit")}</span></button>`;
  }
  const facilityState: FacilityState = { pet: 0, item: "blade", filter: "All" };
  function homeScreen(): string {
    const name = playerName || "Moonleaf";
    const dockTabs: [string, SymbolName][] = [
      ["Shop", "shop"],
      ["Events", "events"],
      ["Mail", "mail"],
      ["Guide", "map"],
    ];
    const landmarks = [
      ["portal", "Adventure PvE", "Adventure", "PvE"],
      ["pets", "Pets", "Pets", ""],

      ["practice", "Practice", "Practice", ""],
      ["forge", "Forge", "Forge", ""],
      ["arena", "Arena PvP", "Arena", "PvP · Soon"],
    ];
    const companion = (landmark: string): string => {
      const pet = companionPets.find((pet) => pet.home.landmark === landmark);
      if (!pet) return "";
      return `<span class="h-companion-pet h-companion-${pet.id}" data-companion="${pet.id}"><img src="/art/companions/animated/${pet.id}-still-v1.webp" alt="${pet.name}, ${pet.element} dragon companion" draggable="false" width="256" height="256"><span class="h-pet-sprite" aria-hidden="true"></span></span>`;
    };
    return `<main class="g-world g-home h-home"><header class="h-header map-header"><button class="h-profile map-control map-profile" data-info="Player profile" aria-label="Player profile: ${escape(name)}">${portrait()}<strong>${escape(name)}</strong></button>${brand(" map-brand")}<div class="h-tools map-tools"><button class="h-quest map-control" data-info="First quest" aria-label="First quest" title="${live?.justCreated ? "Gem joined! Start your journey" : "Quest"}">${svg("map")} <span class="map-control-label">Quest</span></button><button data-info="Preview">Preview</button><button class="map-control" data-info="Settings" aria-label="Settings">${svg("settings")}</button><button data-info="Account" aria-label="Account">${svg("heroes")}</button></div></header>
    <section class="h-scene" aria-label="Gem Island"><div class="h-island"><div class="h-landmarks"><svg class="h-bridges" aria-hidden="true"></svg>${landmarks.map(([id, action, label, sub]) => `<div class="h-landmark-slot h-slot-${id}"><span class="h-bank" aria-hidden="true"></span><button class="h-landmark h-${id}" data-info="${action}" aria-label="${action}"><svg class="h-hit" viewBox="0 0 100 100" aria-hidden="true"><polygon points="15,35 35,10 65,8 85,30 94,80 75,95 22,95 6,80"/></svg><span class="h-building"><img src="/art/home/${id}-v1.webp" srcset="/art/home/${id}-v1-small.webp 384w, /art/home/${id}-v1.webp 768w" sizes="(max-width:699px) 40vw, (max-width:1099px) 38vw, 28vw" width="768" height="768" alt="" draggable="false">${id === "arena" ? '<img class="h-lock" src="/art/campaign/island-lock-v1.webp" alt="" width="64" height="64">' : ""}<span class="h-sign"><strong>${label}</strong>${sub ? `<small>${sub}</small>` : ""}</span></span></button>${companion(id)}</div>`).join("")}</div></div>
    </section>
    <nav class="h-dock" aria-label="Game navigation">${dockTabs.map(([label, icon]) => `<button data-info="${label}" aria-haspopup="dialog"${label === "Mail" ? ` aria-label="${mailHasUpdates ? "Mail, updates available" : "Mail"}"` : ""}>${svg(icon)}<span>${label}</span>${label === "Mail" ? `<i class="h-mail-dot" aria-hidden="true" ${mailHasUpdates ? "" : "hidden"}></i>` : ""}</button>`).join("")}<button class="h-bag" data-info="Inventory" aria-label="Bag" aria-haspopup="dialog"><img src="/art/home/bag-v1-small.webp" alt="" width="64" height="64"><span>Bag</span></button></nav></main>`;
  }

  function openDialog(
    content: string,
    bind?: (overlay: HTMLDivElement, close: () => void) => void,
  ): void {
    const returnFocus = document.activeElement as HTMLElement;
    const overlay = document.createElement("div");
    overlay.className = "g-dialog-backdrop";
    overlay.innerHTML = `<section class="g-dialog" role="dialog" aria-modal="true" aria-labelledby="g-dialog-title"><button class="g-icon-button g-dialog-close" data-close aria-label="Close">${svg("close")}</button>${content}</section>`;
    document.body.append(overlay);
    root.inert = true;
    closeDialog?.();
    const close = () => {
      closeDialog = undefined;
      root.inert = false;
      overlay.remove();
      document.removeEventListener("keydown", key);
      if (returnFocus.isConnected) returnFocus.focus();
      else
        root
          .querySelector<HTMLButtonElement>(
            screen === "create-player"
              ? "[data-change-avatar]"
              : '[data-info="Player profile"]',
          )
          ?.focus();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const buttons = Array.from(
          overlay.querySelectorAll<HTMLElement>(
            "button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]",
          ),
        );
        if (e.shiftKey && document.activeElement === buttons[0]) {
          e.preventDefault();
          buttons[buttons.length - 1]?.focus();
        } else if (
          !e.shiftKey &&
          document.activeElement === buttons[buttons.length - 1]
        ) {
          e.preventDefault();
          buttons[0].focus();
        }
      }
    };
    overlay
      .querySelectorAll("[data-close]")
      .forEach((b) => b.addEventListener("click", close));
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close();
    });
    closeDialog = close;
    document.addEventListener("keydown", key);
    bind?.(overlay, close);
    overlay.querySelector<HTMLButtonElement>("button")?.focus();
  }

  function showAvatarPicker(): void {
    openDialog(
      `<h2 id="g-dialog-title">Choose an avatar</h2><div class="g-avatar-picker" role="group" aria-label="Avatars">${avatars.map((avatar, index) => `<button class="g-avatar-choice" data-avatar="${index}" aria-pressed="${index === avatarIndex}" aria-label="${avatar.name}">${portrait(index)}<span>${avatar.name}</span>${index === avatarIndex ? `<i>${svg("check")}</i>` : ""}</button>`).join("")}</div><button class="g-text-button" data-close>Keep current avatar</button>`,
      (overlay, close) => {
        overlay
          .querySelectorAll<HTMLButtonElement>("[data-avatar]")
          .forEach((button) =>
            button.addEventListener("click", async () => {
              if (busy) return;
              const next = Number(button.dataset.avatar);
              if (live && screen === "home") {
                busy = true;
                overlay
                  .querySelectorAll<HTMLButtonElement>("button")
                  .forEach((b) => (b.disabled = true));
                try {
                  const player = await live.avatar(avatarKeys[next]);
                  if (disposed) return;
                  avatarIndex = Math.max(
                    0,
                    avatarKeys.indexOf(player.avatarKey),
                  );
                } catch (error) {
                  if (disposed) return;
                  close();
                  openDialog(
                    `<h2 id="g-dialog-title">Unable to save avatar</h2><p>${escape(errorMessage(error))}</p>`,
                  );
                  return;
                } finally {
                  busy = false;
                }
              } else avatarIndex = next;
              render();
              close();
            }),
          );
      },
    );
  }

  function showInfo(title: string): void {
    if (title === "Home") return;
    if (title === "Mail") {
      showMail(
        openDialog,
        !!live,
        (id) => updateEconomy(() => players.claimMail(id)),
        refreshMailBadge,
      );
      return;
    }
    if (title === "Shop" && live) {
      showExchange(
        openDialog,
        () => ({ roster, economy }),
        async (species) => {
          const key = exchangeKeys.get(species) ?? crypto.randomUUID();
          exchangeKeys.set(species, key);
          await updateEconomy(() => players.exchange(species, key));
          exchangeKeys.delete(species);
        },
      );
      return;
    }
    if (title === "Inventory" && live) {
      openDialog(
        '<h2 id="g-dialog-title">Bag</h2><p class="h-service-status" role="status"></p><div class="h-service-list"></div><button class="g-text-button" data-bag-retry hidden>Retry</button>',
        (overlay) => {
          const list = overlay.querySelector(".h-service-list")!;
          const status =
            overlay.querySelector<HTMLElement>(".h-service-status")!;
          const retry =
            overlay.querySelector<HTMLButtonElement>("[data-bag-retry]")!;
          const draw = async () => {
            retry.hidden = true;
            status.textContent = "";
            try {
              if (economyNeedsRefresh || !economy) {
                status.textContent = "Updating your bag…";
                await updateEconomy(async () => {});
              }
              if (!economy) return;
              const { balances, inventory } = economy;
              list.innerHTML = `<div class="h-service-card"><b>Prism Stones</b><strong>${balances.PRISM_STONE}</strong></div>
                <div class="h-service-card"><b>Gold</b><strong>${balances.GOLD}</strong></div>
                ${inventory.map((stack) => `<div class="h-service-card"><b>${escape(stack.item.name)}</b><strong>${stack.quantity}</strong></div>`).join("")}`;
              status.textContent = "";
            } catch (error) {
              status.textContent = errorMessage(error);
              retry.hidden = false;
            }
          };
          retry.addEventListener("click", () => void draw());
          void draw();
        },
      );
      return;
    }
    if (title === "Events" && economy) {
      openDialog(
        '<h2 id="g-dialog-title">Events</h2><div class="h-service-list"><article class="h-service-card"><div><h3>Daily login gift</h3><small>3 Prism Stones</small></div><strong class="h-service-tag">Received</strong></article></div><p>A new gift is available at midnight (UTC+7).</p>',
      );
      return;
    }
    if (title === "Shop" || title === "Events") {
      const shop = title === "Shop";
      openDialog(
        `<span class="g-dialog-emblem">${svg(shop ? "shop" : "events")}</span>
        <h2 id="g-dialog-title">${title}</h2>
        <p class="g-mini-label">Coming soon</p>
        <h3>${shop ? "Shard Exchange" : "Daily login gift"}</h3>
        <p>${shop ? "Trade Memory Shards for a pet to add to your collection." : "Visit Gem Island each day to receive 3 Prism Stones."}</p>`,
      );
      return;
    }
    if (title === "Guide") {
      openDialog(elementGuideMarkup);
      return;
    }
    if (title === "Practice") {
      try {
        sessionStorage.setItem(
          "gemora.practiceHome",
          JSON.stringify({
            url: location.pathname + location.search,
            scroll: root.querySelector(".h-scene")?.scrollTop || 0,
          }),
        );
      } catch {
        /* Practice also works without session storage. */
      }
      location.assign("/practice");
      return;
    }
    if (title === "Settings") {
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      openDialog(
        `<h2 id="g-dialog-title">Settings</h2><label class="h-motion-setting"><span>Creature animations<small>${reduced ? "Reduced motion is enabled on your device." : "Bring your island companions to life."}</small></span><input type="checkbox" data-home-motion ${homeMotionEnabled() ? "checked" : ""} ${reduced ? "disabled" : ""}></label><button class="g-text-button" data-settings-account>Account</button><button class="g-text-button" data-settings-preview>About this preview</button>
        ${live ? '<button class="secondary-button" data-settings-sign-out>Sign out</button><p class="h-sign-out-status" role="status"></p>' : ""}`,
        (overlay, close) => {
          overlay
            .querySelector<HTMLInputElement>("[data-home-motion]")
            ?.addEventListener("change", (event) =>
              setHomeMotion((event.target as HTMLInputElement).checked),
            );
          overlay
            .querySelector("[data-settings-account]")
            ?.addEventListener("click", () => {
              close();
              showInfo("Account");
            });
          overlay
            .querySelector("[data-settings-preview]")
            ?.addEventListener("click", () => {
              close();
              showInfo("Preview");
            });
          if (live) {
            const signOut = overlay.querySelector<HTMLButtonElement>(
              "[data-settings-sign-out]",
            )!;
            const status =
              overlay.querySelector<HTMLElement>(".h-sign-out-status")!;
            signOut.addEventListener(
              "click",
              () => void live.signOut(signOut, status),
            );
          }
        },
      );
      return;
    }
    if (live && title === "First quest") {
      change("campaign");
      return;
    }
    if (title === "Pets") {
      openTeam();
      return;
    }
    if (title === "Forge" || title === "Inventory") {
      showFacility(
        title === "Inventory" ? "Bag" : "Forge",
        openDialog,
        facilityState,
      );
      return;
    }
    if (title === "Preview" || title === "First quest") {
      openDialog(
        `<h2 id="g-dialog-title">${title === "Preview" ? "Preview" : "First light"}</h2><p>${title === "Preview" ? (live ? "Your companions and opening encounters are saved to your account. The forge and later encounters are in preview." : "Progress, pets and items are samples. Battles and upgrades are coming soon.") : "Sample quest · Explore Whispering Woods. Quest tracking and rewards are coming soon."}</p>`,
      );
      return;
    }
    if (title === "Adventure PvE") {
      delete campaignState.realm;
      change("campaign");
      return;
    }
    if (live && title === "Account") {
      live.account();
      return;
    }
    if (title === "Player profile") {
      openDialog(
        `<h2 id="g-dialog-title">Profile</h2><div class="g-profile-avatar">${portrait()}</div><p>${escape(playerName || "Moonleaf")}</p><button class="g-primary" data-profile-avatar>Change avatar ${svg("edit")}</button>`,
        (overlay, close) => {
          overlay
            .querySelector("[data-profile-avatar]")
            ?.addEventListener("click", () => {
              close();
              showAvatarPicker();
            });
        },
      );
      return;
    }
    openDialog(
      `<span class="g-dialog-emblem">${svg(title.includes("PvP") ? "swords" : "gem")}</span><p class="g-mini-label">${live ? "GEMORA" : "GEMORA · PREVIEW"}</p><h2 id="g-dialog-title">${escape(title)}</h2><p>${title.includes("PvP") ? "PvP is coming soon." : "Coming soon. Explore the UI while we build this feature."}</p><button class="g-primary g-dialog-confirm" data-close>Got it ${svg("arrow")}</button>`,
    );
  }

  function openTeam(returnToStage?: () => void, enemySpeed?: number) {
    const demoPets: PetSpecies[] = ["gem", "leafwing", "coralfin", "emberhorn"];
    const pets = live
      ? (roster?.pets ?? [])
      : demoPets.map((species) => ({
          ...petCatalog[species],
          species,
          level: 1,
          slot: demoTeam.indexOf(species) + 1 || null,
        }));
    showTeam(
      openDialog,
      pets,
      live ? players.equipment : demoGear.list,
      async (species, items, original) => {
        if (!live) {
          demoGear.replace(items);
          demoTeam = species;
          savePreviewTeam(species);
          return;
        }
        if (savingHome)
          throw new ApiError(
            409,
            "Another update is in progress. Try again in a moment.",
          );
        savingHome = true;
        try {
          const changes = items.flatMap((item, i) => {
            const old = original[i];
            if (
              item.equippedSpecies === old.equippedSpecies &&
              item.equipSlot === old.equipSlot
            )
              return [];
            return [
              {
                id: item.id,
                fromPet: old.equippedSpecies,
                fromSlot: old.equipSlot,
                pet: item.equippedSpecies,
                slot: item.equipSlot,
              },
            ];
          });
          acceptHome(
            await players.saveTeam(
              species,
              changes.length ? changes : undefined,
            ),
          );
        } finally {
          savingHome = false;
        }
      },
      returnToStage,
      enemySpeed,
      live ? players.wornEquipment : undefined,
    );
  }

  function render(): void {
    disposeHome?.();
    disposeHome = undefined;
    disposeCampaign?.();
    disposeCampaign = undefined;
    root.innerHTML =
      (screen === "create-player" ? previewNav() : "") +
      (screen === "create-player"
        ? createPlayerMarkup({
            brand: brand(),
            avatar: avatarButton(),
            playerName,
            live: !!live,
          })
        : screen === "campaign"
          ? campaignMarkup()
          : homeScreen());
    if (screen === "home") {
      refreshMailBadge();
      const scene = root.querySelector<HTMLElement>(".h-scene")!;
      const home = scene.closest<HTMLElement>(".h-home")!;
      const dock = home.querySelector<HTMLElement>(".h-dock")!;
      const header = home.querySelector<HTMLElement>(".h-header")!;
      let stopBridges: (() => void) | undefined;
      const fitScene = () => {
        // The dock occupies the same grid row in both modes, even when it overlays the island.
        const height =
          dock.getBoundingClientRect().top - scene.getBoundingClientRect().top;
        const layout =
          scene.clientWidth >= 900 && height >= 520 ? "panorama" : "route";
        if (home.dataset.layout === layout) return;
        if (home.dataset.layout === "route") homeScroll = scene.scrollTop;
        stopBridges?.();
        stopBridges = undefined;
        home.dataset.layout = layout;
        if (layout === "route") {
          stopBridges = bindIslandBridges(
            scene.querySelector<HTMLElement>(".h-landmarks")!,
          );
          scene.scrollTop = homeScroll;
        } else {
          scene.scrollTop = 0;
        }
      };
      fitScene();
      const observer = new ResizeObserver(fitScene);
      for (const element of [home, header, dock]) observer.observe(element);
      const stopAnimation = bindHomeAnimation(root);
      disposeHome = () => {
        if (home.dataset.layout === "route") homeScroll = scene.scrollTop;
        observer.disconnect();
        stopAnimation();
        stopBridges?.();
      };
    }
    if (screen === "campaign") {
      disposeCampaign = bindCampaign(
        root,
        campaignState,
        () => change("home"),
        openTeam,
      );
    }
    if (live) {
      root
        .querySelectorAll(".g-currency, .g-level, .g-objective")
        .forEach((el) => el.remove());
      root.querySelectorAll(".g-footer span").forEach((el) => {
        if (el.textContent?.includes("Preview")) el.remove();
      });
      const action = root.querySelector(".g-mode-action");
      if (action) action.textContent = "Open map";
      const tag = root.querySelector(".g-mode-tag");
      if (tag) tag.textContent = "MAP PREVIEW";
    }
    root
      .querySelectorAll<HTMLButtonElement>("[data-screen]")
      .forEach((b) =>
        b.addEventListener("click", () => change(b.dataset.screen as Screen)),
      );
    root
      .querySelectorAll<HTMLButtonElement>("[data-info]")
      .forEach((b) =>
        b.addEventListener("click", () => showInfo(b.dataset.info!)),
      );
    root
      .querySelector("[data-change-avatar]")
      ?.addEventListener("click", showAvatarPicker);
    const input = root.querySelector<HTMLInputElement>("#g-player-name");
    input?.addEventListener("input", () => {
      playerName = input.value;
      root.querySelector("#g-name-error")!.textContent = "";
      input.removeAttribute("aria-invalid");
    });
    root.querySelector("#g-suggest")?.addEventListener("click", () => {
      const names = ["Moonleaf", "Starling", "Dewdrop", "Skylark"];
      playerName = names[hintIndex++ % names.length];
      input!.value = playerName;
      input!.dispatchEvent(new Event("input"));
      input!.focus();
    });
    root
      .querySelector("#g-create-form")
      ?.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (busy) return;
        const name = playerName.normalize("NFC").trim().replace(/\s+/g, " ");
        if (
          [...name].length < 3 ||
          [...name].length > 16 ||
          !/^[\p{L}\p{N}][\p{L}\p{M}\p{N}_ ]*$/u.test(name)
        ) {
          root.querySelector("#g-name-error")!.textContent =
            "Use 3–16 characters: letters, numbers, spaces or underscores.";
          input!.setAttribute("aria-invalid", "true");
          input!.focus();
          return;
        }
        playerName = name;
        if (live) {
          busy = true;
          const form = root.querySelector<HTMLFormElement>("#g-create-form")!;
          form.setAttribute("aria-busy", "true");
          root
            .querySelectorAll<HTMLInputElement | HTMLButtonElement>(
              "input,button",
            )
            .forEach((el) => (el.disabled = true));
          const button =
            form.querySelector<HTMLButtonElement>("[type=submit]")!;
          button.textContent = "Creating…";
          try {
            await live.create(name, avatarKeys[avatarIndex]);
          } catch (error) {
            if (!disposed) {
              render();
              root.querySelector("#g-name-error")!.textContent =
                errorMessage(error);
              root.querySelector<HTMLInputElement>("#g-player-name")?.focus();
            }
          } finally {
            busy = false;
          }
          return;
        }
        change("home");
      });
  }
  document.body.classList.toggle("gemora-live", !!live);
  window.addEventListener("popstate", restoreScreen);
  render();
  return () => {
    disposed = true;
    disposeHome?.();
    disposeCampaign?.();
    window.removeEventListener("popstate", restoreScreen);
    closeDialog?.();
    root.inert = false;
    document.body.classList.remove("gemora-preview", "gemora-live");
  };
}
