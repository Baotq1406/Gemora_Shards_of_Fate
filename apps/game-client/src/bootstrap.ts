const preview = new URLSearchParams(window.location.search).get("preview");
if (
  import.meta.env.DEV &&
  preview === "campaign" &&
  location.pathname === "/" &&
  new URLSearchParams(location.search).get("demo") === "woods" &&
  new URLSearchParams(location.search).has("battle")
) {
  void import("./campaign/woods-demo").then(
    async ({ woodsEncounters, demoMap, previewTeam }) => {
      const stage = Number(new URLSearchParams(location.search).get("battle"));
      const demo = woodsEncounters[stage - 1];
      if (!demo || !Number.isInteger(stage)) {
        location.replace(demoMap);
        return;
      }
      const { startBoardPreview } = await import("./board/board-preview");
      const team = previewTeam();
      const { demoEquipment } = await import("./preview/pet-equipment");
      const { combatStats } = await import("@gemora/game-core");
      const gear = await demoEquipment().list();
      startBoardPreview({
        stage,
        demo,
        team,
        builds: Object.fromEntries(
          team.map((s) => [
            s,
            combatStats(
              s,
              gear.filter((i) => i.equippedSpecies === s).map((i) => i.bonus),
            ),
          ]),
        ),
      });
    },
  );
} else if (
  window.location.pathname === "/campaign" &&
  new URLSearchParams(location.search).has("battle")
) {
  void import("./board/opening-board").then(({ startOpeningBoard }) =>
    startOpeningBoard(),
  );
} else if (preview === "board" || window.location.pathname === "/practice") {
  void import("./board/board-preview").then(({ startBoardPreview }) =>
    startBoardPreview(),
  );
} else if (
  import.meta.env.DEV &&
  (preview === "create-player" || preview === "home" || preview === "campaign")
) {
  void import("./preview/player-preview").then(({ startPlayerPreview }) => {
    startPlayerPreview(preview);
  });
} else {
  void import("./main");
}
