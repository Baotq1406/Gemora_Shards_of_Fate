import { bindIslandBridges } from "../home/island-bridges";
import {
  bindHomeAnimation,
  homeMotionEnabled,
  setHomeMotion,
} from "../home/home-animation";
import {
  battleMotionEnabled,
  battleMotionMarkup,
  bindCurrentFps,
  fpsMarkup,
  reducedMotionQuery,
  setBattleMotion,
  setShowFps,
  settingsHeaderMarkup,
  settingsSectionsMarkup,
  showFpsMarkup,
  syncBattleMotionSetting,
} from "./display-settings";
import { playSfx, preloadSfx } from "./sfx";
import {
  audioSettingsMarkup,
  bindAudioSettings,
  musicCreditsMarkup,
} from "./audio-settings";
import { setMusicScene } from "./music";
import { companionPets } from "../team/companion-pets";
import {
  equipmentRoomError,
  eggItemCode,
  summonTicketCode,
  stoneCode,
  catalystCode,
  salvageYield,
} from "@gemora/game-core/economy";
import { showEvents } from "../home/events";
import { showShrine, type ShrineGallery } from "../home/prism-shrine";
import { accountSummons, previewSummons } from "../home/shrine-summons";
import { showShop } from "../home/home-shop";
import { dragonSealCode, shopOffers } from "@gemora/game-core/shop";
import { createShopPreview } from "../home/shop-preview";
import { createRewardWallet } from "../home/reward-wallet";
import type { PlayerIdentity } from "@gemora/shared-types";
import { ApiError, errorMessage } from "../api/http";
import "./player-screen.css";
import "./theme.css";
import "../onboarding/onboarding-frame.css";
import "../home/home-landmarks.css";
import "../campaign/map-header.css";
import "../home/home-panorama-pc.css";
import {
  showEquipmentForge,
  showInventory,
  type InventoryActions,
} from "../home/inventory";
import {
  escapeHtml as escape,
  eggQuantity,
  showMail,
} from "../home/home-services";
import {
  previewTeam,
  previewWoodsRewards,
  savePreviewTeam,
} from "../campaign/woods-demo";
import { demoEquipment, previewEquip } from "../team/pet-equipment";
import { createPreviewGrowth } from "../team/pet-growth-preview";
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
  demoCheckIn?: boolean;
  roster?: Roster;
  economy?: Economy;
  updateHome: (roster: Roster, economy?: Economy) => void;
  justCreated?: boolean;
  player: PlayerIdentity | null;
  create: (name: string, avatar: string) => Promise<void>;
  avatar: (key: string) => Promise<PlayerIdentity>;
  account: () => void;
  refreshSession: () => Promise<void>;
  signOut: (button: HTMLButtonElement, status: HTMLElement) => Promise<void>;
}
const avatarKeys = ["crystal-dragon", "moon", "sun", "leaf", "crystal"];
export function startPlayerScreen(
  initial: Screen,
  live?: PlayerUIOptions,
): () => void {
  const root = document.querySelector<HTMLDivElement>("#app")!;
  preloadSfx("ui/back", "rewards");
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
  const wallet = createRewardWallet(() => economy);
  const shopPreview = createShopPreview();
  if (!live && import.meta.env.DEV) {
    const { totals } = previewWoodsRewards();
    shopPreview.gold += totals.gold ?? 0;
    if (totals.egg)
      shopPreview.stacks.set(
        eggItemCode,
        (shopPreview.stacks.get(eggItemCode) ?? 0) + totals.egg,
      );
  }
  const growthPreview = live
    ? undefined
    : createPreviewGrowth(shopPreview.stacks);
  const demoPets: PetSpecies[] = ["gem", "leafwing", "coralfin", "emberhorn"];
  let mailHasUpdates = false;
  let badgeRequest = 0;
  let savingHome = false;
  let economyNeedsRefresh = false;
  const demoGear = demoEquipment();
  const shrineGallery: ShrineGallery = { pet: "leafwing" };
  const shrinePreview = live
    ? undefined
    : previewSummons(demoPets, demoGear.bagCount, (pulls) => {
        demoGear.addRewards(
          pulls.flatMap((pull) => (pull.itemCode ? [pull.itemCode] : [])),
        );
        for (const pull of pulls) shopPreview.shards += pull.shardsGranted;
      });
  const summons = live?.player
    ? accountSummons(
        live.player.id,
        updateEconomy,
        () => economy?.banner,
        live.refreshSession,
      )
    : shrinePreview;
  let demoTeam: PetSpecies[] = live ? [] : previewTeam();
  let resetTimer: number | undefined;
  let snapshotReceivedAt = performance.now();

  // Re-read the server calendar at its announced midnight, including after a sleeping tab wakes.
  function refreshCalendar() {
    if (disposed || screen !== "home" || !live || document.hidden) return;
    void updateEconomy(async () => {}).catch(() => {
      if (disposed || screen !== "home") return;
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(refreshCalendar, 30_000);
    });
  }

  // The countdown shares the reset scheduler's server-relative clock, including
  // elapsed time before the player opens the calendar.
  function timeUntilCheckInReset() {
    const event = economy?.checkIn;
    return event
      ? Date.parse(event.nextResetAt) -
          Date.parse(event.serverTime) -
          (performance.now() - snapshotReceivedAt)
      : NaN;
  }

  function showCalendarState() {
    wallet.refresh();
    const event = economy?.checkIn;
    const dot = root.querySelector<HTMLElement>(
      '[data-info="Events"] .h-mail-dot',
    );
    if (dot) dot.hidden = !event?.canClaim;
    document
      .querySelector(".home-events")
      ?.dispatchEvent(new Event("economy-updated"));
    window.clearTimeout(resetTimer);
    if (live && screen === "home" && event) {
      resetTimer = window.setTimeout(
        refreshCalendar,
        Math.max(1000, timeUntilCheckInReset() + 100),
      );
    }
  }

  function acceptHome(nextRoster: Roster, nextEconomy?: Economy) {
    if (disposed) return;
    roster = campaignState.roster = nextRoster;
    if (nextEconomy) {
      economy = nextEconomy;
      snapshotReceivedAt = performance.now();
    }
    live?.updateHome(nextRoster, nextEconomy);
    if (nextEconomy) showCalendarState();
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

  async function updateEconomy<T>(action: () => Promise<T>) {
    if (savingHome)
      throw new ApiError(
        409,
        "Another update is in progress. Try again in a moment.",
      );
    savingHome = true;
    economyNeedsRefresh = true;
    try {
      const result = await action();
      if (!disposed) {
        const snapshot = await players.home();
        acceptHome(snapshot.roster, snapshot.economy);
        economyNeedsRefresh = false;
      }
      return result;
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
  function homeScreen(): string {
    const name = playerName || "Moonleaf";
    const dockTabs: [string, SymbolName][] = [
      ["Shop", "shop"],
      ["Events", "events"],
      ["Summon", "summon"],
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
      const desktopOnly = pet.id !== "crystal";
      return `<span class="h-companion-pet h-companion-${pet.id}${desktopOnly ? " h-pc-only" : ""}" data-companion="${pet.id}"><img src="/art/companions/animated/${pet.id}-still-v1.webp" alt="${pet.name}, ${pet.element} dragon companion"${desktopOnly ? ' loading="lazy"' : ""} draggable="false" width="256" height="256"><span class="h-pet-sprite" aria-hidden="true"></span></span>`;
    };
    return `<main class="g-world g-home h-home"><header class="h-header map-header"><button class="h-profile map-control map-profile" data-info="Player profile" aria-label="Player profile: ${escape(name)}">${portrait()}<strong>${escape(name)}</strong></button>${brand(" map-brand")}<div class="h-tools map-tools"><button class="h-quest map-control" data-info="First quest" aria-label="First quest" title="${live?.justCreated ? "Gem joined! Start your journey" : "Quest"}">${svg("map")} <span class="map-control-label">Quest</span></button><button data-info="Preview">Preview</button><button class="h-mail map-control" data-info="Mail" aria-haspopup="dialog" aria-label="${mailHasUpdates ? "Mail, updates available" : "Mail"}" title="Mail">${svg("mail")}<i class="h-mail-dot" aria-hidden="true" ${mailHasUpdates ? "" : "hidden"}></i></button><button class="map-control" data-info="Settings" aria-label="Settings">${svg("settings")}</button><button data-info="Account" aria-label="Account">${svg("heroes")}</button></div>${wallet.markup(true)}</header>
    <section class="h-scene" aria-label="Gem Island"><div class="h-island"><div class="h-landmarks"><svg class="h-bridges" aria-hidden="true"></svg>${landmarks.map(([id, action, label, sub]) => `<div class="h-landmark-slot h-slot-${id}"><span class="h-bank" aria-hidden="true"></span><button class="h-landmark h-${id}" data-info="${action}" aria-label="${action}"><svg class="h-hit" viewBox="0 0 100 100" aria-hidden="true"><polygon points="15,35 35,10 65,8 85,30 94,80 75,95 22,95 6,80"/></svg><span class="h-building"><img src="/art/home/${id}-v1.webp" srcset="/art/home/${id}-v1-small.webp 384w, /art/home/${id}-v1.webp 768w" sizes="(max-width:699px) 40vw, (max-width:1099px) 38vw, 28vw" width="768" height="768" alt="" draggable="false">${id === "arena" ? '<img class="h-lock" src="/art/campaign/island-lock-v1.webp" alt="" width="64" height="64">' : ""}<span class="h-sign"><strong>${label}</strong>${sub ? `<small class="h-sign-status">${sub}</small>` : ""}${id === "arena" ? '<small class="h-pc-only">Coming soon</small>' : ""}</span></span></button>${companion(id)}</div>`).join("")}</div></div>
    </section>
    <nav class="h-dock" aria-label="Game navigation">${dockTabs.map(([label, icon]) => `<button data-info="${label}" aria-haspopup="dialog">${svg(icon)}<span>${label}</span>${label === "Events" ? `<i class="h-mail-dot" aria-hidden="true" ${economy?.checkIn?.canClaim ? "" : "hidden"}></i>` : ""}</button>`).join("")}<button class="h-bag" data-info="Inventory" aria-label="Bag" aria-haspopup="dialog"><img src="/art/home/bag-v1-small.webp" alt="" width="64" height="64"><span>Bag</span></button></nav></main>`;
  }

  function openDialog(
    content: string,
    bind?: (
      overlay: HTMLDivElement,
      close: () => void,
      signal: AbortSignal,
    ) => void,
    panelClass = "",
  ): void {
    const returnFocus = document.activeElement as HTMLElement;
    const overlay = document.createElement("div");
    overlay.className = "g-dialog-backdrop";
    overlay.innerHTML = `<section class="g-dialog ${panelClass}" role="dialog" aria-modal="true" aria-labelledby="g-dialog-title"><button class="g-icon-button g-dialog-close" data-close aria-label="Close">${svg("close")}</button>${content}</section>`;
    document.body.append(overlay);
    closeDialog?.();
    root.inert = true;
    const lifetime = new AbortController();
    const close = () => {
      lifetime.abort();
      wallet.preview(undefined);
      wallet.finish();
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
      if (e.key === "Escape" && !e.repeat) dismiss();
      if (e.key === "Tab") {
        const buttons = Array.from(
          overlay.querySelectorAll<HTMLElement>(
            "button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], summary",
          ),
        ).filter((node) => node.getClientRects().length > 0);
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
    // User dismissal may be locked while the owner presents a committed reward.
    // Programmatic teardown must always remain available to the screen lifecycle.
    const canDismiss = () => !overlay.hasAttribute("data-dismiss-locked");
    function dismiss() {
      if (!canDismiss()) return;
      playSfx("ui/back");
      close();
    }
    overlay.querySelectorAll("[data-close]").forEach((b) =>
      b.addEventListener("click", () => {
        if (canDismiss()) close();
      }),
    );
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) dismiss();
    });
    closeDialog = close;
    document.addEventListener("keydown", key);
    bind?.(overlay, close, lifetime.signal);
    Array.from(overlay.querySelectorAll("button"))
      .find((button) => button.getClientRects().length)
      ?.focus();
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

  function openSummon(back?: { label: string; open: () => void }) {
    if (!summons) return;
    showShrine(
      openDialog,
      {
        gold: () => (live ? (economy?.balances.GOLD ?? 0) : shopPreview.gold),
        eggs: () =>
          live
            ? economy
              ? eggQuantity(economy)
              : 0
            : (shopPreview.stacks.get(eggItemCode) ?? 0),
        tickets: () =>
          live
            ? (economy?.inventory.find((s) => s.itemCode === summonTicketCode)
                ?.quantity ?? 0)
            : (previewWoodsRewards().totals.ticket ?? 0),
        summons,
        forge: () => showInfo("Forge"),
        back,
        exchange: (resume) =>
          openShop("exchange", { label: "Back to Summon", open: resume }),
      },
      shrineGallery,
    );
  }

  // Retain the request key after an uncertain response, including a failed balance refresh.
  let pendingPurchase: { signature: string; key: string } | undefined;
  function openShop(
    tab: "materials" | "exchange" = "exchange",
    back?: { label: string; open: () => void },
  ) {
    const balance = (which: "materials" | "exchange") =>
      which === "materials"
        ? live
          ? (economy?.balances.GOLD ?? 0)
          : shopPreview.gold
        : live
          ? (economy?.inventory.find((s) => s.itemCode === dragonSealCode)
              ?.quantity ?? 0)
          : shopPreview.shards;
    showShop(openDialog, tab, {
      preview: !live,
      back,
      balance,
      buy: async (offer, quantity) => {
        if (live) {
          const signature = offer.code + "/" + quantity;
          if (pendingPurchase?.signature !== signature)
            pendingPurchase = { signature, key: crypto.randomUUID() };
          const key = pendingPurchase.key;
          try {
            await updateEconomy(() =>
              players.exchange(offer.code, quantity, key),
            );
            pendingPurchase = undefined;
          } catch (error) {
            if (
              error instanceof ApiError &&
              error.status >= 400 &&
              error.status < 500
            )
              pendingPurchase = undefined;
            throw error;
          }
          return;
        }
        const gold = offer.group === "Forge",
          cost = offer.price * quantity,
          amount = offer.amount * quantity;
        if (balance(gold ? "materials" : "exchange") < cost)
          throw new Error("Insufficient balance.");
        if (offer.group === "Equipment") {
          const full = equipmentRoomError(demoGear.bagCount(), amount);
          if (full) throw new Error(full);
          demoGear.addRewards(Array<string>(amount).fill(offer.code));
        } else if (offer.code === stoneCode) demoGear.addStones(amount);
        else
          shopPreview.stacks.set(
            offer.code,
            (shopPreview.stacks.get(offer.code) ?? 0) + amount,
          );
        if (gold) shopPreview.gold -= cost;
        else shopPreview.shards -= cost;
        if (offer.group === "Pet growth") growthPreview?.save();
      },
    });
  }

  function showInfo(title: string): void {
    if (title === "Home") return;
    if (title === "Mail") {
      showMail(
        openDialog,
        !!live,
        async (id) => {
          await updateEconomy(() => players.claimMail(id));
        },
        refreshMailBadge,
      );
      return;
    }
    if (title === "Shop") {
      openShop();
      return;
    }
    if (title === "Summon") {
      openSummon();
      return;
    }
    if (title === "Events") {
      showEvents(
        openDialog,
        () => economy,
        wallet,
        timeUntilCheckInReset,
        live
          ? async (date) => {
              if (savingHome || !roster)
                throw new ApiError(409, "Vui lòng thử lại.");
              savingHome = true;
              try {
                const snapshot = await players.claimCheckIn(date);
                acceptHome(roster, snapshot);
              } catch (error) {
                economyNeedsRefresh = true;
                if (
                  error instanceof ApiError &&
                  error.code === "CHECKIN_DATE_CHANGED"
                ) {
                  const home = await players.home();
                  acceptHome(home.roster, home.economy);
                }
                throw error;
              } finally {
                savingHome = false;
              }
            }
          : undefined,
        live?.demoCheckIn,
      );
      if (live && (!economy?.checkIn || economyNeedsRefresh)) refreshCalendar();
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
      location.assign(live ? "/practice" : "/practice?preview=board");
      return;
    }
    if (title === "Settings") {
      const reduced = matchMedia(reducedMotionQuery);
      const display =
        `<label class="display-setting"><span>Lobby animations<small data-lobby-motion-note></small></span><input type="checkbox" data-home-motion></label>` +
        battleMotionMarkup(battleMotionEnabled(), reduced.matches) +
        showFpsMarkup() +
        fpsMarkup("Current FPS", "Measuring…");
      openDialog(
        `${settingsHeaderMarkup("g-dialog-title")}
        <div class="settings-panel-body">
          ${settingsSectionsMarkup(display, audioSettingsMarkup() + musicCreditsMarkup())}
          <footer class="settings-panel-footer">
            <button type="button" data-settings-account>${svg("heroes")}Account</button>
            <button type="button" data-settings-preview>About this preview</button>
            ${live ? '<button type="button" data-settings-sign-out>Sign out</button><p class="h-sign-out-status" role="status"></p>' : ""}
          </footer>
        </div>`,
        (overlay, close, signal) => {
          bindAudioSettings(overlay, signal);
          const lobbyMotion =
            overlay.querySelector<HTMLInputElement>("[data-home-motion]")!;
          const lobbyNote = overlay.querySelector("[data-lobby-motion-note]")!;
          const battleMotion = overlay.querySelector<HTMLInputElement>(
            "[data-battle-motion]",
          )!;
          function syncMotion() {
            lobbyMotion.checked = homeMotionEnabled() && !reduced.matches;
            lobbyMotion.disabled = reduced.matches;
            lobbyNote.textContent = reduced.matches
              ? "Reduced motion is enabled on your device."
              : "Animate island companions and reward collection.";
            syncBattleMotionSetting(
              overlay,
              battleMotionEnabled(),
              reduced.matches,
            );
          }
          syncMotion();
          reduced.addEventListener("change", syncMotion, { signal });
          lobbyMotion.addEventListener("change", () =>
            setHomeMotion(lobbyMotion.checked),
          );
          battleMotion.addEventListener("change", () =>
            setBattleMotion(battleMotion.checked),
          );
          const showFps =
            overlay.querySelector<HTMLInputElement>("[data-show-fps]")!;
          showFps.addEventListener(
            "change",
            () => setShowFps(showFps.checked),
            {
              signal,
            },
          );
          bindCurrentFps(
            overlay.querySelector<HTMLElement>("[data-settings-fps]")!,
            signal,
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
        "settings-panel",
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
      showInventory(
        openDialog,
        title === "Forge" ? "Forge" : "Bag",
        inventoryActions(),
      );
      return;
    }
    if (title === "Preview" || title === "First quest") {
      openDialog(
        `<h2 id="g-dialog-title">${title === "Preview" ? "Preview" : "First light"}</h2><p>${title === "Preview" ? (live ? "Your companions, equipment and Forge upgrades are saved to your account." : "Try battles and Forge upgrades with this preview collection.") : "Sample quest · Explore Whispering Woods. Quest tracking and rewards are coming soon."}</p>`,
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

  function inventoryActions(): InventoryActions {
    const demoStacks = () => {
      const stack = (itemCode: string, name: string, quantity: number) => ({
        itemCode,
        item: { name },
        quantity,
      });
      return [
        ...shopOffers
          .filter((o) => shopPreview.stacks.has(o.code))
          .map((o) => stack(o.code, o.name, shopPreview.stacks.get(o.code)!)),
        stack(dragonSealCode, "Dragon Seal", shopPreview.shards),
        stack("IRON_ORE", "Iron Ore", shopPreview.materials.ore),
        stack("CRYSTAL_SHARD", "Crystal Shard", shopPreview.materials.shard),
        stack(catalystCode, "Wild Drake Scale", demoGear.scales()),
        stack(stoneCode, "Upgrade Stone", demoGear.stones()),
      ];
    };
    return {
      load: async () => {
        if (live) {
          const snapshot = await players.inventory();
          return {
            gear: snapshot.equipment.entries,
            stacks: snapshot.items.entries,
          };
        }
        return { gear: await demoGear.list(), stacks: demoStacks() };
      },
      enhance: async (id, level) => {
        if (live) await players.enhance(id, level);
        else demoGear.enhance(id, level);
      },
      dismantle: async (id) => {
        if (live) {
          await players.dismantle(id);
          return;
        }
        const copy = (await demoGear.list()).find((item) => item.id === id)!;
        demoGear.dismantle(id, salvageYield(copy.itemCode));
      },
      dismantleBatch: async (key, selection) => {
        if (!live) {
          const used = demoStacks().filter((item) => item.quantity > 0).length;
          return {
            count: selection.length,
            stones: demoGear.dismantleBatch(selection, used),
          };
        }
        const receipt = await players.dismantleBatch(key, selection);
        return {
          count: receipt.entries.reduce(
            (total, entry) => total - Math.min(0, entry.delta),
            0,
          ),
          stones:
            receipt.entries.find((entry) => entry.itemCode === stoneCode)
              ?.delta ?? 0,
        };
      },
    };
  }

  let pendingGrowth:
    | { signature: string; key: string; selection: number[] | number }
    | undefined;
  function openTeam(returnToStage?: () => void, enemySpeed?: number) {
    const pets = live
      ? (roster?.pets ?? [])
      : [...(shrinePreview?.owned ?? demoPets)].map((species) => ({
          ...petCatalog[species],
          species,
          level: 1,
          slot: demoTeam.indexOf(species) + 1 || null,
        }));
    showTeam(openDialog, pets, {
      gear: {
        list: live ? players.equipment : demoGear.list,
        worn: live ? players.wornEquipment : demoGear.list,
        forge: (dialog, id, done) =>
          showEquipmentForge(dialog, inventoryActions(), id, done),
        equip: async (pet, slot, item, current) => {
          if (live)
            return players.equip(pet, slot, item?.id ?? null, {
              targetId: current?.id ?? null,
              fromPet: item?.equippedSpecies ?? null,
              fromSlot: item?.equipSlot ?? null,
            });
          const next = previewEquip(
            await demoGear.list(),
            pet,
            slot,
            item?.id ?? null,
          );
          demoGear.replace(next);
          return next;
        },
      },
      growth: growthPreview ?? {
        state: (pet) => {
          const p = roster!.pets.find((p) => p.species === pet)!;
          return { level: p.level, exp: p.exp ?? 0, cap: p.levelCap ?? 30 };
        },
        count: (code) =>
          economy?.inventory.find((i) => i.itemCode === code)?.quantity ?? 0,
        use: async (pet, amounts) => {
          const p = roster!.pets.find((p) => p.species === pet)!;
          const selection = p.level === p.levelCap ? p.levelCap! : amounts;
          const signature = pet + JSON.stringify(amounts);
          const pending = (pendingGrowth ??= {
            signature,
            selection,
            key: crypto.randomUUID(),
          });
          if (pending.signature !== signature)
            throw new ApiError(409, "Retry your previous pet upgrade first.");
          try {
            await updateEconomy(async () => {
              const next = await players.growPet(
                pet,
                pending.key,
                pending.selection,
              );
              acceptHome(next);
            });
            pendingGrowth = undefined;
          } catch (error) {
            if (
              error instanceof ApiError &&
              error.status >= 400 &&
              error.status < 500
            )
              pendingGrowth = undefined;
            throw error;
          }
        },
      },
      saveTeam: async (species) => {
        if (!live) {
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
          acceptHome(await players.saveTeam(species));
        } finally {
          savingHome = false;
        }
      },
      resume: returnToStage,
      enemySpeed,
      summon: returnToStage
        ? undefined
        : () => openSummon({ label: "Back to Pets", open: () => openTeam() }),
    });
  }

  function render(): void {
    setMusicScene(screen === "create-player" ? undefined : "island");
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
      showCalendarState();
      document.addEventListener("visibilitychange", refreshCalendar);
      const scene = root.querySelector<HTMLElement>(".h-scene")!;
      const home = scene.closest<HTMLElement>(".h-home")!;
      const dock = home.querySelector<HTMLElement>(".h-dock")!;
      const header = home.querySelector<HTMLElement>(".h-header")!;
      let stopBridges: (() => void) | undefined;
      const fitScene = () => {
        // The dock occupies the same grid row in both modes, even when it overlays the island.
        const height =
          dock.getBoundingClientRect().top - scene.getBoundingClientRect().top;
        // Very tall windows use the island route: filling them with the wide
        // panorama would crop interactive buildings at the sides.
        const layout =
          scene.clientWidth >= 900 &&
          scene.clientWidth / home.clientHeight >= 1.2 &&
          height >= 520
            ? "panorama"
            : "route";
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
        window.clearTimeout(resetTimer);
        document.removeEventListener("visibilitychange", refreshCalendar);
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
        live ? () => updateEconomy(players.claimOpeningRewards) : undefined,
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
    root.querySelectorAll<HTMLButtonElement>("[data-screen]").forEach((b) =>
      b.addEventListener("click", () => {
        change(b.dataset.screen as Screen);
      }),
    );
    root.querySelectorAll<HTMLButtonElement>("[data-info]").forEach((b) =>
      b.addEventListener("click", () => {
        showInfo(b.dataset.info!);
      }),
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
  const entry = new URL(location.href);
  if (initial === "home" && entry.searchParams.get("summon") === "1") {
    entry.searchParams.delete("summon");
    history.replaceState(history.state, "", entry);
    openSummon();
  }
  return () => {
    disposed = true;
    setMusicScene(undefined);
    disposeHome?.();
    disposeCampaign?.();
    window.removeEventListener("popstate", restoreScreen);
    closeDialog?.();
    root.inert = false;
    document.body.classList.remove("gemora-preview", "gemora-live");
  };
}
