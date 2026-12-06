import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import {
  legalMoves,
  previewMatchMove,
} from "../../../packages/game-core/src/index.ts";
import {
  applyOpeningMove,
  createOpeningBattle,
} from "../../../packages/game-core/src/opening.ts";

test("Practice lends eligible gear and shows its effect with a sparring target on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/practice?seed=1&renderer=dom");
  await page.getByRole("button", { name: "Team & targets" }).click();
  const settings = page.locator("#b-config");
  await settings.getByText("Try an equipment set").click();
  await settings.locator('[name="set-emberhorn"]').selectOption("PRISM_WARDEN");
  await settings
    .getByLabel("Sparring targets can attack and be defeated")
    .check();
  await settings.getByRole("button", { name: "Apply & train" }).click();
  await page.locator("#b-player-hud summary").click();
  await expect(page.locator("[data-battle-set]")).toHaveText("Prism Warden");
  await page.getByRole("button", { name: /Fire Breath/ }).click();
  await expect(page.locator("[data-battle-set]")).toHaveText(
    /Ready in 3 turns/,
  );
  await expect(page.locator("#b-player-hud")).toContainText(
    "Shield granted 84",
  );
  await expect(page.locator("#b-player-hud")).toContainText("Mana granted 6");
});

test("the final piece previews activation, and a subsequent swap does not invalidate the issued PvE ticket", async ({
  page,
}) => {
  test.skip(
    !process.env.TEST_DATABASE_URL,
    "Requires an isolated PostgreSQL database",
  );
  const { Client } = await import("pg");
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  const post = (path, data) =>
    page.request.post("/api/v1/" + path, {
      data,
      headers: { Origin: "http://localhost:8080" },
    });
  const id = randomUUID().slice(0, 8);
  const login = {
    email: "sets-" + id + "@example.test",
    password: "Forest journey 2026!",
  };
  let userId;
  try {
    expect((await post("auth/register", login)).status()).toBe(201);
    const auth = await (await post("auth/login", login)).json();
    userId = auth.user.id;
    expect(
      (
        await post("players/me/onboarding", { playerName: "Gear" + id })
      ).status(),
    ).toBe(200);
    const home = await (
      await page.request.get("/api/v1/players/me/home")
    ).json();
    for (const [i, piece] of ["CREST", "COLLAR", "BRACER"].entries()) {
      await db.query(
        'INSERT INTO "OwnedEquipment" (id, "profileId", "itemCode", "equippedSpecies", "equipSlot") VALUES ($1, $2, $3, $4, $5)',
        [
          randomUUID(),
          home.player.id,
          "SUNFORGE_SOVEREIGN_" + piece,
          i < 2 ? "gem" : null,
          i < 2 ? i + 1 : null,
        ],
      );
    }
    await page.goto("/home");
    await page.getByRole("button", { name: "Pets", exact: true }).click();
    await page.locator('[data-pick="gem"]').click();
    await expect(page.locator(".pet-set")).toContainText(
      "Sunforge Sovereign · 2/3",
    );
    await page.locator('[data-slot="3"]').click();
    const picker = page.locator("dialog.equipment-picker");
    await picker
      .getByRole("button", { name: /Sunforge Sovereign Bracer/ })
      .click();
    await expect(picker.locator(".gear-compare")).toContainText(
      "2/3 → 3/3 · Activates",
    );
    await picker.getByRole("button", { name: "Equip", exact: true }).click();
    await expect(page.locator(".pet-set")).toContainText("3/3 · Active");

    const ticket = await (
      await post("players/me/opening/start", { stage: 1 })
    ).json();
    expect(ticket.builds.gem.equipmentSet).toBe("SUNFORGE_SOVEREIGN");
    await page.locator('[data-slot="3"]').click();
    await picker.getByRole("button", { name: "Leave slot empty" }).click();
    await expect(picker.locator(".gear-compare")).toContainText(
      "3/3 → 2/3 · Deactivates",
    );
    await picker.getByRole("button", { name: "Unequip", exact: true }).click();
    await expect(page.locator(".pet-set")).toContainText("2/3");
    const next = await (
      await post("players/me/opening/start", { stage: 1 })
    ).json();
    expect(next.builds.gem.equipmentSet).toBeUndefined();

    const moves = [];
    let state = createOpeningBattle(1, ticket.team, ticket.builds, ticket.seed);
    while (state.status === "active") {
      const move =
        state.rage >= 100
          ? ["ultimate"]
          : state.heroes[0].mana >= 40
            ? ["skill"]
            : [
                "swap",
                ...(legalMoves(state.board).find((candidate) =>
                  new Map(
                    previewMatchMove(state, candidate, null).collected,
                  ).has("attack"),
                ) ?? legalMoves(state.board)[0]),
              ];
      moves.push(move);
      state = applyOpeningMove(state, move).state;
    }
    expect(state.status).toBe("won");
    expect(
      (
        await post("players/me/opening/complete", {
          stage: 1,
          battleId: ticket.battleId,
          moves,
        })
      ).status(),
    ).toBe(200);
  } finally {
    if (userId) await db.query('DELETE FROM "User" WHERE id = $1', [userId]);
    await db.end();
  }
});
