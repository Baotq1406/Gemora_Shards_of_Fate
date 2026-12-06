import {
  woodsStageRewards,
  type CampaignProgress,
  type WoodsChest,
  type WoodsPrize,
  type WoodsPrizeKind,
  type WoodsReceipt,
} from "@gemora/game-core/opening";
import "./campaign-rewards.css";

const items: Record<WoodsPrizeKind, { art: string; name: string }> = {
  gold: { art: "gold-coin", name: "Gold" },
  egg: { art: "rainbow-gacha-egg", name: "Rainbow Eggs" },
  stone: { art: "upgrade-stone", name: "Upgrade Stone" },
  berry: { art: "pet-exp-berry-small", name: "Small EXP Berries" },
  scale: { art: "wild-drake-scale", name: "Wild Drake Scale" },
  ticket: { art: "prism-relic", name: "Free Summon" },
};

function itemIcon(kind: WoodsPrizeKind) {
  return `<img class="campaign-prize-icon" src="/art/items/${items[kind].art}.webp" alt="" width="26" height="26">`;
}

function chestName(chest: WoodsChest) {
  return chest === "forest" ? "Forest Chest" : "Egg Chest";
}

function chestIcon(chest: WoodsChest) {
  const crest = chest === "forest" ? "pet-exp-berry-small" : items.egg.art;
  return `<span class="campaign-chest" data-chest="${chest}" aria-hidden="true">
    <img src="/art/items/shrine-gear-chest.webp" alt="" width="50" height="50">
    <img src="/art/items/${crest}.webp" alt="" width="18" height="18"></span>`;
}

export function rewardPreview(stage: number, progress?: CampaignProgress) {
  const rewards = woodsStageRewards(stage, !progress);
  const { forest, eggChest } = rewards;
  const guaranteed = [
    rewards.tickets
      ? `<span>${itemIcon("ticket")}${rewards.tickets} Free Summons</span>`
      : "",
    rewards.gold ? `<span>${itemIcon("gold")}${rewards.gold} Gold</span>` : "",
  ].join("");
  const stars = rewards.eggsPerStar
    ? `<ul class="campaign-star-rewards" aria-label="Star rewards">${[1, 2, 3]
        .map((star) => {
          const claimed = (progress?.rewardedStars ?? 0) >= star;
          return `<li data-claimed="${claimed}"><span>${star}★</span>${itemIcon("egg")} ${claimed ? "Claimed" : `+${rewards.eggsPerStar}`}</li>`;
        })
        .join("")}</ul>`
    : "";
  const bonuses = [
    rewards.stoneChance
      ? `<span aria-label="Upgrade Stone · ${rewards.stoneChance}%" title="Upgrade Stone">${itemIcon("stone")} ${rewards.stoneChance}%</span>`
      : "",
    rewards.berryChance
      ? `<span aria-label="Small EXP Berry · ${rewards.berryChance}%" title="Small EXP Berry">${itemIcon("berry")} ${rewards.berryChance}%</span>`
      : "",
  ].join("");
  const chests = [
    forest
      ? `<details><summary>${chestIcon("forest")} ${chestName("forest")} · ${forest.chance}%</summary>
      <p>${forest.berries.chance}% · ${forest.berries.min}–${forest.berries.max} Small EXP Berries<br>
      ${forest.gold.chance}% · ${forest.gold.min}–${forest.gold.max} Gold<br>
      ${forest.scaleChance}% · 1 Wild Drake Scale</p></details>`
      : "",
    eggChest
      ? `<details><summary>${chestIcon("eggs")} ${chestName("eggs")} · ${eggChest.chance === 100 ? "Guaranteed" : `${eggChest.chance}%`}</summary>
      <p>${eggChest.min}–${eggChest.max} Rainbow Eggs</p></details>`
      : "",
  ].join("");
  if (!guaranteed && !stars && !bonuses && !chests && !progress) return "";
  return `<section class="campaign-rewards" aria-label="Stage rewards">
    ${progress ? `<div class="campaign-best">Best · ${progress.bestStars}/3 ★</div>` : ""}
    ${guaranteed ? `<div class="campaign-reward-row">${guaranteed}</div>` : ""}
    ${stars}
    ${bonuses ? `<div class="campaign-reward-row" aria-label="Possible item drops">${bonuses}</div>` : ""}
    ${chests}</section>`;
}

function displayPrize(prize: WoodsPrize, pending: boolean) {
  const { name } = items[prize.kind];
  const label =
    prize.quantity === 1 && prize.kind === "berry"
      ? "Small EXP Berry"
      : prize.quantity > 1 && prize.kind === "ticket"
        ? "Free Summons"
        : name;
  return `<span>${itemIcon(prize.kind)} +${prize.quantity} ${label}${pending ? " · Saved for later" : ""}</span>`;
}

export function victoryRewards(receipt: WoodsReceipt) {
  const direct: string[] = [];
  const chests: string[] = [];
  for (const [index, prize] of receipt.prizes.entries()) {
    const contents = displayPrize(prize, receipt.pending.includes(index));
    if (!prize.chest) direct.push(contents);
    else
      chests.push(`<details class="campaign-earned-chest">
      <summary>${chestIcon(prize.chest)}<span>Open ${chestName(prize.chest)}</span></summary>
      <div class="campaign-reward-row">${contents}</div></details>`);
  }
  return (
    (direct.length
      ? `<div class="campaign-reward-row">${direct.join("")}</div>`
      : "") + chests.join("")
  );
}
