import { OPENING } from "@gemora/game-core/opening";
import { players } from "../api/players";
import { ApiError, errorMessage } from "../api/http";
import { startBoardPreview } from "./board-preview";

export async function startOpeningBoard() {
  const stage = Number(new URLSearchParams(location.search).get("battle"));
  const back = "/campaign?realm=nature";
  const root = document.querySelector<HTMLElement>("#app")!;
  root.textContent = "Loading your team…";
  try {
    const { roster } = await players.home();
    const team = roster.pets
      .filter((p) => p.slot !== null)
      .map((p) => p.species);
    if (
      !Number.isInteger(stage) ||
      !OPENING[stage - 1] ||
      stage > roster.openingCleared + 1 ||
      !team.length
    ) {
      location.replace(back);
      return;
    }
    startBoardPreview({ stage, team });
  } catch (error) {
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
