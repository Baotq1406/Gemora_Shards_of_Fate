import { test, expect } from "@playwright/test";

const url = "/?preview=campaign&realm=nature&demo=woods&battle=1&seed=17011";
const menu = page => page.locator('dialog[aria-labelledby="b-pause-title"]');
const snapshot = page => page.evaluate(() => ({
  tiles: [...document.querySelectorAll("[data-cell]")].map(cell => [cell.dataset.tile, cell.dataset.kind, cell.dataset.special]),
  turn: document.querySelector("#b-turn").textContent,
  heroes: document.querySelector("#b-player-hud").textContent,
  enemies: document.querySelector("#b-target-hud").textContent,
}));

for (const renderer of ["dom", "pixi"]) {
  test(`PvE pause preserves the turn clock and guards leaving with ${renderer}`, async ({ page }) => {
    await page.clock.install();
    if (renderer === "pixi") await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${url}&renderer=${renderer}`);
    await expect(page.locator("#b-board")).toHaveAttribute("data-renderer", renderer);
    await expect(page.locator("#b-board")).toHaveAttribute("aria-busy", "false");
    await page.locator("[data-pause]").click();
    await expect(menu(page)).toBeVisible();
    const remaining = await page.locator(".b-turn-clock b").textContent();
    const before = await snapshot(page);
    await page.clock.fastForward(60000);
    expect(await page.locator(".b-turn-clock b").textContent()).toBe(remaining);
    expect(await snapshot(page)).toEqual(before);
    await menu(page).getByRole("button", { name: "Settings", exact: true }).click();
    await menu(page).getByRole("checkbox", { name: "Battle motion" }).uncheck();
    await menu(page).getByRole("button", { name: "Back", exact: true }).click();
    await menu(page).getByRole("button", { name: "Back to Map" }).click();
    await expect(menu(page).getByRole("heading")).toHaveText("Return to map?");
    await menu(page).getByRole("button", { name: "Stay in Battle" }).click();
    await menu(page).getByRole("button", { name: "Resume" }).click();
    await expect(menu(page)).not.toBeVisible();
    await page.clock.fastForward(2000);
    expect(await page.locator(".b-turn-clock b").textContent()).not.toBe(remaining);
    await page.locator(".b-home").click();
    await expect(menu(page).getByRole("heading")).toHaveText("Return to map?");
    await menu(page).getByRole("button", { name: "Back to Map" }).click();
    await expect(page.locator("[data-cell]")).toHaveCount(0);
  });

  test(`pausing during playback resumes the same outcome with ${renderer}`, async ({ page }) => {
    await page.goto(`${url}&renderer=${renderer}`);
    await expect(page.locator("#b-board")).toHaveAttribute("data-renderer", renderer);
    await expect(page.locator("#b-board")).toHaveAttribute("aria-busy", "false");
    await page.locator("[data-hint]").click();
    const indices = await page.locator(".b-hinted").evaluateAll(cells => cells.map(cell => cell.dataset.cell));
    await page.locator(`[data-cell="${indices[0]}"]`).click();
    await page.locator(`[data-cell="${indices[1]}"]`).click();
    await expect(page.locator("#b-board")).toHaveAttribute("aria-busy", "true");
    await page.locator("[data-pause]").click();
    await expect(menu(page)).toBeVisible();
    const held = await snapshot(page);
    await page.waitForTimeout(800);
    expect(await snapshot(page)).toEqual(held);
    await menu(page).getByRole("button", { name: "Settings", exact: true }).click();
    await menu(page).getByRole("checkbox", { name: "Battle motion" }).uncheck();
    await menu(page).getByRole("button", { name: "Back", exact: true }).click();
    await menu(page).getByRole("button", { name: "Resume" }).click();
    await expect(page.locator("#b-board")).toHaveAttribute("aria-busy", "false", { timeout: 20000 });
    const resumed = await snapshot(page);
    await page.goto(`${url}&renderer=${renderer}`);
    await expect(page.locator("#b-board")).toHaveAttribute("data-renderer", renderer);
    await expect(page.locator("#b-board")).toHaveAttribute("aria-busy", "false");
    await page.locator("[data-pause]").click();
    await menu(page).getByRole("button", { name: "Settings", exact: true }).click();
    await menu(page).getByRole("checkbox", { name: "Battle motion" }).uncheck();
    await menu(page).getByRole("button", { name: "Back", exact: true }).click();
    await menu(page).getByRole("button", { name: "Resume" }).click();
    await page.locator(`[data-cell="${indices[0]}"]`).click();
    await page.locator(`[data-cell="${indices[1]}"]`).click();
    await expect(page.locator("#b-board")).toHaveAttribute("aria-busy", "false");
    expect(await snapshot(page)).toEqual(resumed);
  });
}

test("the meadow guide pauses the clock without shifting the skill controls", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await page.goto(`${url}&renderer=dom`);
  const skills = page.locator("#b-skills");
  const position = () => skills.evaluate(element => element.getBoundingClientRect().top + scrollY);
  const before = await position();
  const guide = page.getByRole("button", { name: "Match rules" });
  await guide.click();
  await expect(menu(page).getByRole("heading")).toHaveText("Match rules");
  const clock = page.locator(".b-turn-clock b");
  const time = await clock.textContent();
  await page.clock.fastForward(60000);
  await expect(clock).toHaveText(time);
  expect(await position()).toBe(before);
  await page.keyboard.press("Escape");
  await expect(guide).toBeFocused();
});

test("Escape and returning from a hidden tab keep control of resume", async ({ page }) => {
  await page.goto(`${url}&renderer=dom`);
  await expect(page.locator("#b-board")).toHaveAttribute("aria-busy", "false");
  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu(page)).not.toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(menu(page)).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(menu(page)).toBeVisible();
  await menu(page).getByRole("button", { name: "Resume" }).click();
  await expect(page.locator("#b-board")).toHaveAttribute("aria-busy", "false");
});
