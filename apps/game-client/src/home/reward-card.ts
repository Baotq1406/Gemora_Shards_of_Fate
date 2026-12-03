import type { Economy } from "../api/players";
import { ClaimedRibbon } from "./claimed-ribbon";
import { svg } from "../app/icons";

type Reward = Economy["checkIn"]["rewards"][number];
interface CardProps {
  day: number;
  reward: Reward;
  state: "today" | "done" | "locked";
  animate: boolean;
}

/** Both card sizes share status semantics and the wallet's item flight anchors. */
function rewardCard(
  { day, reward, state, animate }: CardProps,
  grand: boolean,
) {
  const action =
    state === "today"
      ? `<button type="button" data-collect aria-label="Claim Day ${day}">Claim</button>`
      : state === "locked"
        ? `<small>${svg("lock")} Locked</small>`
        : ClaimedRibbon(animate);
  return `<article class="check-in-day ${state}${grand ? " grand-reward" : ""}" data-day="${day}">
    <header>${grand ? '<span class="grand-ribbon">Grand reward</span>' : ""}<b>${grand ? svg("spark") : ""}Day ${day}${grand ? svg("spark") : ""}</b></header>
    <div class="check-in-amounts"><span><img data-reward="eggs" src="/art/items/rainbow-gacha-egg.webp" alt="Eggs" />x${reward.eggs}</span><span><img data-reward="gold" src="/art/items/gold-coin.webp" alt="Gold" />x${reward.gold}</span></div>
    <div class="check-in-action">${action}</div>
  </article>`;
}

export const DailyRewardCard = (props: CardProps) => rewardCard(props, false);
export const GrandRewardCard = (props: CardProps) => rewardCard(props, true);
