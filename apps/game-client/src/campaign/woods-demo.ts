import { isBattleSpecies, type PetSpecies } from "@gemora/game-core/catalog";
import type { Species } from "@gemora/game-core";
import {
  OPENING,
  rollWoodsReward,
  woodsRealm,
  woodsStageRewards,
  type CampaignProgress,
  type VictoryStars,
  type WoodsPrizeKind,
} from "@gemora/game-core/opening";
const demoMap = "/?preview=campaign&realm=nature&demo=woods";
// Carry only the entry mode through demo battles and map return links. Exiting
// from a signed-in campaign must reload its roster and normal unlock rules.
export function woodsDemoUrl(): string {
  return location.pathname === "/campaign" ||
    new URLSearchParams(location.search).get("return") === "campaign"
    ? `${demoMap}&return=campaign`
    : demoMap;
}
export function woodsDemoExitUrl(): string {
  return new URLSearchParams(location.search).get("return") === "campaign"
    ? "/campaign?realm=nature"
    : "/?preview=campaign&realm=nature";
}
export const woodsDemoActive = () =>
  import.meta.env.DEV &&
  location.pathname === "/" &&
  new URLSearchParams(location.search).get("preview") === "campaign" &&
  new URLSearchParams(location.search).get("demo") === "woods";
export const woodsEncounters = OPENING;

type PreviewBalance = Extract<WoodsPrizeKind, "gold" | "egg" | "ticket">;
type DemoRewards = {
  progress: CampaignProgress[];
  totals: Partial<Record<PreviewBalance, number>>;
};
const rewardsKey = "gemora.preview.woods-rewards";

export function previewWoodsRewards(): DemoRewards {
  try {
    const saved = sessionStorage.getItem(rewardsKey);
    if (saved) return JSON.parse(saved) as DemoRewards;
  } catch {
    // Preview data can be reset without affecting a signed-in profile.
  }
  return { progress: [], totals: {} };
}

export function winWoodsPreview(stage: number, stars: VictoryStars) {
  const saved = previewWoodsRewards();
  let progress = saved.progress.find((row) => row.stage === stage);
  const reward = rollWoodsReward(stage, stars, progress, (limit) =>
    Math.floor(Math.random() * limit),
  );
  if (!progress) {
    progress = { realm: woodsRealm, stage, bestStars: 0, rewardedStars: 0 };
    saved.progress.push(progress);
  }
  progress.bestStars = Math.max(progress.bestStars, stars);
  if (woodsStageRewards(stage, reward.firstReward).eggsPerStar)
    progress.rewardedStars = progress.bestStars;
  for (const { kind, quantity } of reward.prizes)
    if (kind === "gold" || kind === "egg" || kind === "ticket")
      saved.totals[kind] = (saved.totals[kind] ?? 0) + quantity;
  sessionStorage.setItem(rewardsKey, JSON.stringify(saved));
  return { ...reward, pending: [] };
}

export function spendPreviewTickets(count: number) {
  const saved = previewWoodsRewards();
  const balance = saved.totals.ticket ?? 0;
  if (balance < count) return false;
  saved.totals.ticket = balance - count;
  sessionStorage.setItem(rewardsKey, JSON.stringify(saved));
  return true;
}

export function previewTeam(): Species[] {
  const saved = (sessionStorage.getItem("gemora.preview.team") ?? "")
    .split(",")
    .filter(isBattleSpecies);
  return saved.length &&
    saved.length <= 3 &&
    new Set(saved).size === saved.length
    ? saved
    : ["gem", "leafwing"];
}
export function savePreviewTeam(team: PetSpecies[]) {
  sessionStorage.setItem("gemora.preview.team", team.join(","));
}
