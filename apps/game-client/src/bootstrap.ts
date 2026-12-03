const preview = new URLSearchParams(window.location.search).get("preview");
if (
  import.meta.env.DEV &&
  preview === "campaign" &&
  location.pathname === "/" &&
  new URLSearchParams(location.search).get("demo") === "woods" &&
  new URLSearchParams(location.search).has("battle")
) {
  void import("./campaign/woods-demo").then(
    async ({ woodsEncounters, woodsDemoUrl, previewTeam }) => {
      const stage = Number(new URLSearchParams(location.search).get("battle"));
      const demo = woodsEncounters[stage - 1];
      if (!demo || !Number.isInteger(stage)) {
        location.replace(woodsDemoUrl());
        return;
      }
      const { startBattleScreen } = await import("./battle/battle-screen");
      const team = previewTeam();
      const { demoEquipment } = await import("./team/pet-equipment");
      const { combatStats } = await import("@gemora/game-core");
      const gear = await demoEquipment().list();
      startBattleScreen({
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
  void import("./campaign/opening-board").then(({ startOpeningBoard }) =>
    startOpeningBoard(),
  );
} else if (preview === "board" || window.location.pathname === "/practice") {
  void import("./battle/battle-screen").then(({ startBattleScreen }) =>
    startBattleScreen(),
  );
} else if (
  import.meta.env.DEV &&
  (preview === "create-player" || preview === "home" || preview === "campaign")
) {
  void import("./app/player-screen").then(({ startPlayerScreen }) => {
    startPlayerScreen(preview);
  });
} else {
  void import("./main");
}
