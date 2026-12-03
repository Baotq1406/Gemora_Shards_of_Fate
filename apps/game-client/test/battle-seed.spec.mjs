import { test, expect } from "@playwright/test";
import { createOpeningBattle } from "@gemora/game-core/opening";

const board = page => page.locator("[data-cell]").evaluateAll(cells =>
  cells.map(cell => cell.dataset.kind));

async function restartBattle(page) {
  await page.getByRole("button", { name: "Pause battle" }).click();
  await page.getByRole("button", { name: "Restart Battle" }).click();
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  await expect(page.locator("[data-cell]")).toHaveCount(49);
}

for (const renderer of ["dom", "pixi"]) {
  test(`new training sessions randomize the board with ${renderer}`, async ({ page }) => {
    await page.goto(`/practice?renderer=${renderer}`);
    await expect(page.locator("#b-board")).toHaveAttribute("data-renderer", renderer);
    await expect(page.locator("[data-cell]")).toHaveCount(49);
    const first = await board(page);
    await page.locator("[data-reset]").click();
    expect(await board(page)).not.toEqual(first);
    const reset = await board(page);
    await page.reload();
    await expect(page.locator("[data-cell]")).toHaveCount(49);
    expect(await board(page)).not.toEqual(reset);
    await page.goto(`/practice?renderer=${renderer}&seed=0`);
    await expect(page.locator("[data-cell]")).toHaveCount(49);
    const pinned = await board(page);
    await page.locator("[data-reset]").click();
    expect(await board(page)).toEqual(pinned);
    await page.reload();
    await expect(page.locator("[data-cell]")).toHaveCount(49);
    expect(await board(page)).toEqual(pinned);
  });
}

test("demo re-entry and reset use fresh boards", async ({ page }) => {
  await page.goto("/?preview=campaign&realm=nature&demo=woods&battle=1");
  await expect(page.locator("[data-cell]")).toHaveCount(49);
  const first = await board(page);
  await restartBattle(page);
  expect(await board(page)).not.toEqual(first);
  await page.reload();
  await expect(page.locator("[data-cell]")).toHaveCount(49);
  expect(await board(page)).not.toEqual(first);
});

test("story uses the issued seed and reset starts another ticket", async ({ page }) => {
  let starts = 0;
  await page.route("**/api/v1/players/me/opening/start", route =>
    route.fulfill({ json: {
      battleId: `ticket-${++starts}`, seed: starts, team: ["gem"], builds: {},
    } }));
  await page.goto("/campaign?realm=nature&battle=1&seed=99");
  await expect(page.locator("[data-cell]")).toHaveCount(49);
  const first = await board(page);
  expect(first).toEqual(createOpeningBattle(1, ["gem"], undefined, 1).board.map(tile => tile.kind));
  await restartBattle(page);
  await expect.poll(() => starts).toBe(2);
  await expect(page.locator("[data-cell]")).toHaveCount(49);
  expect(await board(page)).not.toEqual(first);
});
