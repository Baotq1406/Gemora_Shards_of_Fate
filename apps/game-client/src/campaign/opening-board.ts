import { OPENING } from "@gemora/game-core/opening";
import { players } from "../api/players";
import { ApiError, errorMessage } from "../api/http";
import { startBattleScreen } from "../battle/battle-screen";

export async function startOpeningBoard() {
  const params = new URLSearchParams(location.search);
  const realm = params.get("realm") ?? "nature";
  const localStage = Number(params.get("battle"));
  const stage =
    OPENING.findIndex(
      (foe) => foe.realm === realm && foe.stage === localStage,
    ) + 1;
  const back = OPENING.some((foe) => foe.realm === realm)
    ? `/campaign?realm=${realm}`
    : "/campaign";
  const root = document.querySelector<HTMLElement>("#app")!;
  root.textContent = "Loading your team…";
  try {
    if (!OPENING[stage - 1]) {
      location.replace(back);
      return;
    }
    const snapshot = await players.startOpening(stage);
    startBattleScreen({ stage, ...snapshot });
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      location.replace(back);
      return;
    }
    if (
      error instanceof ApiError &&
      (error.status === 401 || error.status === 403)
    ) {
      location.replace("/");
      return;
    }
    root.textContent = errorMessage(error) + " ";
    const retry = document.createElement("button");
    retry.textContent = "Retry";
    retry.onclick = () => void startOpeningBoard();
    root.append(retry);
  }
}
