import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import {
  combatStats,
  enhancedBonus,
  equipmentCatalog,
  legalMoves,
  previewMatchMove,
} from "../../../packages/game-core/src/index.ts";
import {
  applyOpeningMove,
  createOpeningBattle,
} from "../../../packages/game-core/src/opening.ts";

test("Practice uses the equipped pieces and actual set bonus on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const gear = equipmentCatalog
    .filter((item) => item.set?.code === "PRISM_WARDEN")
    .map((item, index) => ({
      id: String(index),
      itemCode: item.code,
      name: item.name,
      bonus: enhancedBonus(item.bonus, index === 0 ? 3 : 0),
      equippedSpecies: "emberhorn",
      equipSlot: index + 1,
    }));
  await page.route("**/players/me/equipment?scope=worn", (route) =>
    route.fulfill({ json: gear }),
  );
  await page.goto("/practice?seed=1&renderer=dom");
  await page.getByRole("button", { name: "Practice Setup" }).click();
  const settings = page.locator("#b-config");
  await settings.locator(".b-setup-advanced summary").click();
  await expect(settings.locator(".b-setup-advanced select")).toHaveCount(2);
  await expect(settings).not.toContainText("trial set");
  await settings.getByRole("button", { name: "Start new session" }).click();

  const stats = combatStats("emberhorn", gear.map((item) => item.bonus));
  await page.locator("#b-player-hud summary").click();
  await expect(page.locator("#b-player-hud")).toContainText(`ATK ${stats.atk}`);
  await expect(page.locator("#b-player-hud")).toContainText(
    `/ ${stats.maxHp.toLocaleString("en-US")}`,
  );
  await expect(page.locator("[data-battle-set]")).toHaveText("Prism Warden");
  await page.getByRole("button", { name: /Fire Breath/ }).click();
  await expect(page.locator("[data-battle-set]")).toHaveText(
    /Ready in 3 turns/,
  );
  await expect(page.locator("#b-player-hud")).toContainText(
    `Shield granted ${Math.floor(stats.maxHp * 0.06)}`,
  );
  await expect(page.locator("#b-player-hud")).toContainText("Mana granted 6");

  await page.getByRole("button", { name: "Reset session" }).click();
  await expect(page.locator("[data-battle-set]")).toHaveText("Prism Warden");
  gear[2].equippedSpecies = "coralfin";
  await page.reload();
  await expect(page.locator("#b-player-hud")).toContainText(
    `ATK ${combatStats("emberhorn", gear.slice(0, 2).map((item) => item.bonus)).atk}`,
  );
  await expect(page.locator("[data-battle-set]")).toHaveCount(0);
});

test("Practice from the preview lobby reads the gear saved in Pets", async ({ page }) => {
  await page.goto("/?preview=home");
  await page.getByRole("button", { name: "Pets", exact: true }).click();
  await page.locator('[data-pick="emberhorn"]').click();
  await page.locator('[data-slot="1"]').click();
  const picker = page.locator("dialog.equipment-picker");
  await picker.getByRole("button", { name: /Frostfin Crest/ }).click();
  await picker.getByRole("button", { name: "Equip", exact: true }).click();
  await expect(page.locator('[data-slot="1"]')).toContainText("Frostfin Crest");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  const fang = equipmentCatalog.find((item) => item.code === "FROSTFIN_CREST");
  const stats = combatStats("emberhorn", [fang.bonus]);
  await expect(page.locator("#b-player-hud")).toContainText(`ATK ${stats.atk}`);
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
    let state = createOpeningBattle(1, ticket.team, ticket.builds, ticket.seed, ticket.rules);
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
