import { checkInRewards, eggItemCode } from "@gemora/game-core/economy";
import { CheckInProgress } from "./check-in-progress";
import { DailyRewardCard, GrandRewardCard } from "./reward-card";
import { homeMotionEnabled } from "./home-animation";
import { errorMessage } from "../api/http";
import type { Economy } from "../api/players";
import type { RewardWallet } from "./reward-wallet";
import "./check-in.css";
import { playSfx } from "../app/sfx";

/** Owns event content and returns its refresh callback to the event shell. */
export function mountCheckIn(
  container: HTMLElement,
  getEconomy: () => Economy | undefined,
  wallet: RewardWallet,
  timeUntilReset: () => number,
  signal: AbortSignal,
  claim?: (date: string) => Promise<void>,
  demoCheckIn = false,
) {
  container.innerHTML = `<div class="check-in" lang="en">
    <p class="check-in-intro">Collect eggs and gold daily. Earn triple rewards on Day 7!</p><div class="check-in-grid"></div><footer><div class="check-in-progress" tabindex="-1"></div><output aria-live="polite"></output></footer></div>`;
  const panel = container.querySelector<HTMLElement>(".check-in")!;
  const grid = panel.querySelector<HTMLElement>(".check-in-grid")!;
  const progress = panel.querySelector<HTMLElement>(".check-in-progress")!;
  const updateProgress = CheckInProgress(progress, timeUntilReset);
  const status = panel.querySelector("output")!;
  // Demo replay is local to this panel. Server balances and claim history stay
  // authoritative for every other feature and are restored when it closes.
  let replay: Economy | undefined;
  const currentEconomy = () => replay ?? getEconomy();
  const reset = document.createElement("button");
  reset.className = "g-text-button";
  reset.textContent = "Reset demo";
  reset.type = "button";
  if (import.meta.env.DEV && demoCheckIn && claim)
    panel.querySelector("footer")!.append(reset);
  reset.addEventListener("click", () => {
    const economy = getEconomy();
    if (busy || !economy?.checkIn) return;
    replay = structuredClone(economy);
    replay.checkIn.claimedDays = 0;
    replay.checkIn.canClaim = true;
    wallet.preview(replay);
    draw();
  });
  let busy = false;
  function draw(animatedDay?: number) {
    // The request broadcasts a refresh before resolving. Preserve the card until presentation.
    if (busy) return;
    const economy = currentEconomy();
    const event = economy?.checkIn;
    const claimed = event?.claimedDays ?? 0;
    const available = event?.canClaim ?? false;
    grid.innerHTML = (event?.rewards ?? checkInRewards)
      .map((reward, i) => {
        const today = !!claim && available && i === claimed;
        const done = i < claimed;
        const state = done ? "done" : today ? "today" : "locked";
        const Card =
          i === checkInRewards.length - 1 ? GrandRewardCard : DailyRewardCard;
        return Card({
          day: i + 1,
          reward,
          state,
          animate: animatedDay === i + 1,
        });
      })
      .join("");
    updateProgress(event);
    reset.disabled = busy || !economy?.checkIn;
    status.textContent = !claim
      ? "Sign in to claim rewards."
      : !event
        ? "Loading rewards..."
        : "";
  }
  grid.addEventListener("click", async (click) => {
    const button =
      click.target instanceof Element &&
      click.target.closest<HTMLButtonElement>("[data-collect]");
    if (!button) return;
    const event = currentEconomy()?.checkIn;
    if (!event?.canClaim || !claim || busy) return;
    busy = button.disabled = true;
    reset.disabled = true;
    button.textContent = "Claiming…";
    wallet.hold();
    const day = event.claimedDays + 1;
    try {
      if (replay) {
        const reward = event.rewards[event.claimedDays];
        replay.balances.GOLD += reward.gold;
        const eggs = replay.inventory.find(
          (stack) => stack.itemCode === eggItemCode,
        );
        if (eggs) eggs.quantity += reward.eggs;
        else
          replay.inventory.push({
            itemCode: eggItemCode,
            quantity: reward.eggs,
            item: { name: "Rainbow Gacha Eggs" },
          });
        replay.checkIn.claimedDays++;
        replay.checkIn.canClaim = false;
      } else await claim(event.gameDate);
      busy = false;
      const animate =
        panel.isConnected &&
        homeMotionEnabled() &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches;
      draw(animate ? day : undefined);
      if (panel.isConnected && document.activeElement === document.body)
        progress.focus({ preventScroll: true });
      reset.disabled = true;
      const card = grid.querySelector(`[data-day="${day}"]`);
      if (card?.classList.contains("done")) {
        if (panel.isConnected) playSfx("rewards/claim", { signal });
        card.scrollIntoView({ block: "nearest" });
        if (animate) {
          await wallet.collect(panel, day, signal);
          const ribbon = card.querySelector(".claimed-ribbon-enter");
          ribbon?.classList.remove("claimed-ribbon-enter");
        } else if (panel.isConnected)
          playSfx("rewards/gold", { signal, delay: 200, gain: 0.65 });
      }
    } catch (error) {
      busy = false;
      draw();
      status.textContent = errorMessage(error);
    } finally {
      wallet.finish();
      busy = false;
      reset.disabled = !currentEconomy()?.checkIn;
    }
  });
  draw();
  return draw;
}
