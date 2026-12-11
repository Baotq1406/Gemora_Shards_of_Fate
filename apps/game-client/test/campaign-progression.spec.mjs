import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { legalMoves, WOODS_BALANCE_RULES } from "@gemora/game-core";
import {
  OPENING,
  createOpeningBattle,
  applyOpeningMove,
} from "@gemora/game-core/opening";

function winningMoves(stage, snapshot) {
  let state = createOpeningBattle(
    stage,
    snapshot.team,
    snapshot.builds,
    snapshot.seed,
    snapshot.rules,
  );
  const moves = [];
  while (state.status === "active") {
    const choices = [
      ["skill"],
      ["ultimate"],
      ...legalMoves(state.board).map((pair) => ["swap", ...pair]),
    ];
    let best;
    for (const move of choices) {
      const outcome = applyOpeningMove(state, move);
      if (!outcome.ok) continue;
      const next = outcome.state,
        hero = next.heroes[next.actor];
      const score =
        -next.enemies[0].hp * 5 +
        hero.hp * 0.05 +
        hero.mana * 0.5 +
        next.rage * 0.4 +
        (move[0] === "swap" ? 0 : 1) -
        (next.status === "lost" ? 5000 : 0);
      if (!best || score > best.score) best = { next, move, score };
    }
    moves.push(best.move);
    state = best.next;
  }
  expect(state.status).toBe("won");
  return moves;
}

test("an owned Shrine pet can lead a versioned PvE ticket and claim its reward once", async ({ page }) => {
  test.skip(!process.env.TEST_DATABASE_URL, "Requires isolated backend");
  const id = randomUUID().slice(0, 8);
  const auth = { email: `v21-${id}@example.test`, password: "Forest journey 2026!" };
  const post = (path, data) => page.request.post("/api/v1/" + path, {
    data, headers: { Origin: "http://localhost:8080" },
  });
  const { Client } = await import("pg");
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  let userId;
  try {
    expect((await post("auth/register", auth)).status()).toBe(201);
    userId = (await (await post("auth/login", auth)).json()).user.id;
    expect((await post("players/me/onboarding", {
      playerName: "Skill" + id, avatarKey: "crystal-dragon",
    })).status()).toBe(200);
    const { player } = await (await page.request.get("/api/v1/players/me/home")).json();
    await db.query(
      'INSERT INTO "OwnedPet" ("profileId", species, level, "levelCap") VALUES ($1, $2, 60, 60)',
      [player.id, "noctyra"],
    );
    expect((await post("players/me/team", { species: ["noctyra", "gem"] })).status()).toBe(200);
    const ticket = await (await post("players/me/opening/start", { stage: 1 })).json();
    expect(ticket.rules).toBe(WOODS_BALANCE_RULES);
    expect(ticket.team).toEqual(["noctyra", "gem"]);
    const moves = winningMoves(1, ticket);
    const complete = () => post("players/me/opening/complete", { stage: 1, moves, battleId: ticket.battleId });
    const won = await complete();
    expect(won.status()).toBe(200);
    const { victory } = await won.json();
    expect(victory.firstReward).toBe(true);
    expect((await (await complete()).json()).victory).toEqual(victory);
    const { rows } = await db.query('SELECT COUNT(*) FROM "CampaignRewardReceipt" WHERE "profileId" = $1', [player.id]);
    expect(Number(rows[0].count)).toBe(1);
  } finally {
    if (userId) await db.query('DELETE FROM "User" WHERE id = $1', [userId]);
    await db.end();
  }
});

test("Whispering Woods unlocks ten stages and preserves first-clear rewards", async ({
  page,
}, testInfo) => {
  test.skip(!process.env.TEST_DATABASE_URL, "Requires isolated backend");
  test.setTimeout(180000);
  const id = randomUUID().slice(0, 8);
  const post = (path, data) =>
    page.request.post("/api/v1/" + path, {
      data,
      headers: { Origin: "http://localhost:8080" },
    });
  const credentials = {
    email: `campaign-${id}@example.test`,
    password: "Forest journey 2026!",
  };
  expect((await post("auth/register", credentials)).status()).toBe(201);
  expect((await post("auth/login", credentials)).status()).toBe(200);
  expect(
    (
      await post("players/me/onboarding", {
        playerName: "Gem" + id,
        avatarKey: "crystal-dragon",
      })
    ).status(),
  ).toBe(200);
  // Progression is tested with a veteran team so the random battle seed cannot
  // turn a fragile starter strategy into a loss late in the map.
  const { Client } = await import("pg");
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  const profile = (await (await page.request.get("/api/v1/players/me/home")).json()).player;
  await db.connect();
  try {
    await db.query('UPDATE "OwnedPet" SET level = 60, "levelCap" = 60 WHERE "profileId" = $1', [profile.id]);
  } finally {
    await db.end();
  }
  let battleId;
  const complete = (stage, moves) =>
    post("players/me/opening/complete", { stage, moves, battleId });
  expect((await complete(2, [])).status()).toBe(409);
  expect((await complete(1, [])).status()).toBe(400);
  for (const [i, foe] of OPENING.entries()) {
    const stage = i + 1;
    await page.setViewportSize({
      width: foe.stage % 2 ? 390 : 1280,
      height: 844,
    });
    await page.goto("/campaign?realm=" + foe.realm);
    await page.locator(`[data-stage="${foe.stage - 1}"]`).click();
    await expect(page.locator(".d-encounter-badge")).toContainText(foe.enemy);
    const started = page.waitForResponse((r) =>
      r.url().endsWith("/opening/start"),
    );
    await page.getByRole("link", { name: "Play", exact: true }).click();
    const snapshot = await (await started).json();
    battleId = snapshot.battleId;
    const target = page.getByRole("button", {
      name: "Target " + foe.enemy,
      exact: true,
    });
    await expect(target).toBeVisible();
    await target.locator("img").evaluate((img) => img.decode());
    const hp = foe.hp.toLocaleString("en-US");
    await expect(page.locator("#b-target-hud")).toContainText(
      `${hp} / ${hp} HP`,
    );
    await expect(target.locator("img")).toHaveCSS("opacity", "1");
    await expect(target.locator('[data-clip="idle"]')).toHaveCount(0);
    if (foe.stage === 10)
      await page.screenshot({ path: testInfo.outputPath(foe.sprite + ".png") });
    const proof = winningMoves(stage, snapshot);
    const response = await complete(stage, proof);
    expect(response.status()).toBe(200);
    const saved = await response.json();
    expect(saved.openingCleared).toBe(stage);
    expect(saved.victory.firstReward).toBe(true);
    if (stage === 10) {
      const eggChest = saved.victory.prizes.find(p => p.chest === "eggs");
      expect(eggChest.quantity).toBeGreaterThanOrEqual(5);
      expect(eggChest.quantity).toBeLessThanOrEqual(10);
      expect((await (await complete(stage, proof)).json()).victory).toEqual(saved.victory);
    }
    if (stage === 1)
      expect((await (await complete(stage, proof)).json()).pets).toHaveLength(
        2,
      );
  }
  expect((await complete(11, [])).status()).toBe(400);
  await page.goto("/campaign?realm=nature");
  await expect(page.locator(".d-node.cleared")).toHaveCount(10);
  await page.locator('[data-stage="9"]').click();
  const boss = page.getByRole("dialog");
  await expect(boss.getByText(/Forest Chest.*10%/)).toBeVisible();
  await boss.locator("summary").filter({ hasText: /Egg Chest.*3%/ }).click({ timeout: 5000 });
  await expect(boss.getByText(/1.3 Rainbow Eggs/)).toBeVisible();
  await page.keyboard.press("Escape");
  const realmToggle = page.locator('[data-action="woods-realms"]');
  if (await realmToggle.isVisible()) await realmToggle.click();
  await page.getByRole("button", { name: "Water realm, locked" }).click({ timeout: 5000 });
  await expect(page.getByRole("dialog")).toContainText("future update");
});

test("woods demo opens all ten opponents without a player session", async ({
  page,
}) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("gemora.preview.pet-growth.v1", JSON.stringify({
      pets: { gem: { level: 12, cap: 30, exp: 0 } },
      stock: {},
    }));
  });
  const writes = [];
  const renderRequests = [];
  page.on("request", (r) => {
    if (r.method() === "POST") writes.push(r.url());
    if (r.url().includes("/pixi-board.")) renderRequests.push(r.url());
  });
  await page.goto("/?preview=campaign&realm=nature&demo=woods");
  await expect(page.locator(".d-node.available")).toHaveCount(10);
  await page.locator('[data-stage="9"]').click();
  const encounter = await page.locator(".d-encounter-badge").innerText();
  await page.getByRole("button", { name: "Edit team" }).click();
  await expect(page.getByText(/Lead 101\.1 SPD/)).toBeVisible();
  await page.getByRole("button", { name: "Back to encounter" }).click();
  await expect(page.locator(".d-encounter-badge")).toHaveText(encounter);
  await page.getByRole("button", { name: "Edit team" }).click();
  await page.locator('[data-position="0"]').click();
  await page.locator('[data-pick="coralfin"]').click();
  await page.getByRole("button", { name: "Save team" }).click();
  await expect(page.locator(".d-encounter-badge")).toHaveText(encounter);
  await page.getByRole("button", { name: "Edit team" }).click();
  await expect(page.locator('[data-position="0"]')).toContainText("Coralfin");
  await page.getByRole("button", { name: "Back to encounter" }).click();
  expect(renderRequests).toEqual([]);
  const before = await page.locator(".d-map-scroll").evaluate(el => el.scrollTop);
  await page.getByRole("link", { name: "Play demo" }).click();
  await expect(page.locator("#b-board")).toHaveAttribute("data-renderer", "pixi");
  await expect(page.locator("#b-target-hud")).toContainText("Elderbloom");
  await page.getByRole("link", { name: "Back to Whispering Woods" }).click();
  await page.locator(".b-pause-dialog").getByRole("button", { name: "Back to Map" }).click();
  await expect(page.locator(".d-node.available")).toHaveCount(10);
  await expect(page.locator('[data-stage="9"]')).toBeFocused();
  expect(await page.locator(".d-map-scroll").evaluate(el=>el.scrollTop)).toBe(before);
  expect(writes).toEqual([]);
});
