import "./app/sfx";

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
      const { demoEquipment, equipmentOnPet } =
        await import("./team/pet-equipment");
      const { total } = await import("./team/pet-profile");
      const { readDemoGrowth } = await import("./team/pet-growth-preview");
      const gear = await demoEquipment().list();
      startBattleScreen({
        stage,
        demo,
        team,
        builds: Object.fromEntries(
          team.map((s) => [
            s,
            {
              ...total(s, gear, readDemoGrowth(s).level),
              equipmentSet: equipmentOnPet(gear, s).find((set) => set.active)
                ?.active,
            },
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
  void import("./battle/practice-board").then(({ startPracticeBoard }) =>
    startPracticeBoard(preview === "board"),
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
