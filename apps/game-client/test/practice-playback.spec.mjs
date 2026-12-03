import { test, expect } from "@playwright/test";
import {
  createPractice,
  swapTiles,
} from "../../../packages/game-core/src/index.ts";

test("practice loads Pixi on demand and a context loss during a rotated board's fall preserves the turn", async ({
  page,
}) => {
  const errors = [];
  const pixiRequests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (/pixi-board|\/pixi_js[.]/.test(request.url()))
      pixiRequests.push(request.url());
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.goto("/?preview=home");
  await expect(
    page.getByRole("button", { name: "Practice", exact: true }),
  ).toBeVisible();
  expect(pixiRequests).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/practice?seed=1");
  const board = page.locator("#b-board");
  await expect(board).toHaveAttribute("data-renderer", "pixi");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator('[data-cell="31"]').click();
  await page.locator('[data-cell="32"]').click();
  await page
    .locator(".b-gem-tally > span")
    .first()
    .waitFor({ state: "attached" });
  await page.locator(".b-pixi-board").evaluate((canvas) => {
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    gl.getExtension("WEBGL_lose_context").loseContext();
  });
  await expect(board).toHaveAttribute("data-renderer", "dom");
  await expect(board).toHaveAttribute("aria-busy", "false", { timeout: 15000 });
  const expected = swapTiles(createPractice(1), 31, 32).state;
  expect(
    await board
      .locator("[data-cell]")
      .evaluateAll((cells) => cells.map((cell) => Number(cell.dataset.tile))),
  ).toEqual(expected.board.map((tile) => tile.id));
  await expect(board.locator(".b-pixi-board")).toHaveCount(0);
  await expect(board.locator(".b-gem:not([hidden])")).toHaveCount(49);
  expect(errors).toEqual([]);
});

// The four-wave move leaves ample time to interrupt an actual fall. Use the rules
// as the oracle so a shared bug in both renderers cannot pass a parity comparison.
for (const renderer of ["dom", "pixi"]) {
  test(`skipping the first cascade on ${renderer} commits all four waves once`, async ({
    page,
  }) => {
    const outcome = swapTiles(createPractice(1), 31, 32);
    expect(
      outcome.frames.filter((frame) => frame.stage === "fall"),
    ).toHaveLength(4);
    await page.goto(`/practice?seed=1&renderer=${renderer}`);
    const board = page.locator("#b-board");
    await expect(board).toHaveAttribute("data-renderer", renderer);

    // Observe before the swap so even a one-frame reward flash would be recorded.
    await page.evaluate(() => {
      const tray = document.querySelector(".b-reward-tray");
      window.payoutsSeen = 0;
      new MutationObserver((records) => {
        // Removing 'hidden' starts a payout. Even if hidden again in the same task,
        // the second mutation retains the previously visible state.
        if (!tray.hidden || records.some((record) => record.oldValue === null))
          window.payoutsSeen++;
      }).observe(tray, {
        attributes: true,
        attributeOldValue: true,
        attributeFilter: ["hidden"],
      });
      window.stableManaNode = document.querySelector('[data-mana="0"]');
    });
    await page.locator('[data-cell="31"]').click();
    await page.locator('[data-cell="32"]').click();
    await page
      .locator(".b-gem-tally > span")
      .first()
      .waitFor({ state: "attached" });
    expect(await page.evaluate(() => window.stableManaNode.isConnected)).toBe(
      true,
    );
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    const settings = page.getByRole("dialog", { name: "Settings" });
    await settings.getByRole("checkbox", { name: "Battle motion" }).uncheck();
    await settings.getByRole("button", { name: "Close", exact: true }).click();
    await expect(board).toHaveAttribute("aria-busy", "false");
    expect(await page.evaluate(() => window.payoutsSeen)).toBe(0);
    const actual = await page
      .locator("[data-cell]")
      .evaluateAll((cells) =>
        cells.map((cell) => [
          Number(cell.dataset.tile),
          cell.dataset.kind,
          cell.dataset.special,
        ]),
      );
    expect(actual).toEqual(
      outcome.state.board.map((tile) => [tile.id, tile.kind, tile.special]),
    );
    const hero = outcome.state.heroes[outcome.state.actor];
    await expect(page.locator('[data-mana="0"]')).toContainText(
      `${hero.mana}/100`,
    );
    await expect(page.locator("[data-rage]")).toHaveText(
      `${outcome.state.rage}/100`,
    );
    await expect(page.locator("#b-turn")).toHaveText(
      String(outcome.state.turn),
    );
    await expect(page.locator(".b-reward-tray")).toBeHidden();
    await expect(page.locator(".b-gem-tally")).toBeEmpty();
    await page.locator('[data-actor="1"]').click();
    await expect(page.locator("#b-player-hud")).toContainText("Coralfin");
  });
}
