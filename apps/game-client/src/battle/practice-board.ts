import {
  combatStats,
  equipmentSetProgress,
  type TeamBuild,
} from "@gemora/game-core";
import { isBattleSpecies } from "@gemora/game-core/catalog";
import { ApiError, errorMessage } from "../api/http";
import { players, type GearItem } from "../api/players";
import { startBattleScreen } from "./battle-screen";

function practiceBuilds(items: GearItem[]): TeamBuild {
  const builds: TeamBuild = {};
  for (const species of new Set(items.map((item) => item.equippedSpecies))) {
    if (!species || !isBattleSpecies(species)) continue;
    const gear = items.filter((item) => item.equippedSpecies === species);
    builds[species] = {
      ...combatStats(
        species,
        gear.map((item) => item.bonus),
      ),
      equipmentSet: equipmentSetProgress(
        gear.map((item) => item.itemCode),
      ).find((set) => set.active)?.active,
    };
  }
  return builds;
}

export async function startPracticeBoard(preview: boolean) {
  const root = document.querySelector<HTMLElement>("#app")!;
  root.textContent = "Loading equipped gear.";
  let gear: GearItem[];
  try {
    gear =
      preview && import.meta.env.DEV
        ? await (await import("../team/pet-equipment")).demoEquipment().list()
        : await players.wornEquipment();
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 401 ||
        error.code === "PROFILE_REQUIRED" ||
        (import.meta.env.DEV && (error.status === 500 || error.status === 502)))
    ) {
      startBattleScreen();
      return;
    }
    root.textContent = errorMessage(error) + " ";
    const retry = document.createElement("button");
    retry.textContent = "Retry";
    retry.onclick = () => void startPracticeBoard(preview);
    root.append(retry);
    return;
  }
  // A visit uses the loadout last saved in Pets, including across local resets.
  startBattleScreen(undefined, practiceBuilds(gear));
}
