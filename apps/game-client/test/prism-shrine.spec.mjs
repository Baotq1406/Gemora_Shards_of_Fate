import { test, expect } from "@playwright/test";

test("sanctuary signals each rarity before exposing the reward", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?preview=home");
  await page.getByRole("button", { name: "Open Summon", exact: true }).click();
  for (const [tier, roll, ringColor] of [
    [3, 0.99, "rgb(88, 170, 255)"],
    [4, 0.05, "rgb(182, 135, 255)"],
    [5, 0, "rgb(255, 190, 75)"],
  ]) {
    await page.evaluate((tierRoll) => {
      const original = Math.random;
      const rolls = [tierRoll, 0.99, 0]; // Each pull is equipment.
      try {
        Math.random = () => rolls.shift() ?? 0;
        document.querySelector('[data-action="one"]').click();
      } finally {
        Math.random = original;
      }
    }, roll);
    const intro = page.locator(".shrine-intro");
    await expect(intro).toHaveAttribute("data-tier", String(tier));
    await expect(intro.locator(".shrine-intro-orbit i").first()).toHaveCSS("border-top-color", ringColor);
    await expect(intro.locator(".shrine-intro-orbit i:visible")).toHaveCount(
      tier - 2,
    );
    await expect(intro.locator(".shrine-intro-emblem")).toHaveJSProperty(
      "complete",
      true,
    );
    expect(
      await intro
        .locator(".shrine-intro-emblem")
        .evaluate((img) => img.naturalWidth),
    ).toBeGreaterThan(0);
    await expect(page.locator(".shrine-card")).toHaveCount(0);
    if (tier !== 5) {
      await page.getByRole("button", { name: "Skip summon intro" }).click();
    }
    await page
      .getByRole("button", { name: "Open chest 1", exact: true })
      .click();
    await expect(
      page.locator(`.shrine-card[data-stars="${tier}"] .shrine-face`),
    ).toBeVisible();
    await page.getByRole("button", { name: "Done", exact: true }).click();
  }
});

test("mixed batch opens chests and eggs by rarity, with Skip and Replay", async ({
  page,
}) => {
  await page.goto("/?preview=home");
  await page.getByRole("button", { name: "Open Summon", exact: true }).click();
  // Draw a chest of each rarity, a three-star dragon and a duplicate five-star dragon.
  await page.evaluate(() => {
    const rolls = [
      [0, 0, 0],
      [0.9, 0.9, 0],
      [0.05, 0.9, 0],
      [0, 0.9, 0],
      [0.9, 0, 0],
      ...Array(4).fill([0.9, 0.9, 0]),
      [0, 0, 0],
    ].flat();
    const random = Math.random;
    try {
      Math.random = () => rolls.shift() ?? 0;
      document.querySelector('[data-action="ten"]').click();
    } finally {
      Math.random = random;
    }
  });
  const tiles = page.locator(".shrine-card");
  await expect(page.locator(".shrine-intro")).toHaveAttribute("data-tier", "5");
  await expect(tiles).toHaveCount(0);
  await page.getByRole("button", { name: "Skip summon intro" }).click();
  const progress = page.locator(".shrine-result-actions output");
  await expect(tiles.locator(".shrine-chest")).toHaveCount(7);
  await expect(tiles.locator(".shrine-hatch")).toHaveCount(3);
  await expect(tiles.locator(".shrine-face:visible")).toHaveCount(0);
  await expect(page.locator(".shrine-card[data-stars]")).toHaveCount(0);
  await expect(progress).toHaveText("0 / 10 revealed");
  for (const [position, color, shake] of [
    [2, "#58aaff", "none"],
    [3, "#b687ff", "shrine-rock-chest"],
    [4, "#ffbe4b", "shrine-rock-chest"],
  ]) {
    const tile = tiles.nth(position - 1);
    await page
      .getByRole("button", { name: `Open chest ${position}`, exact: true })
      .click();
    await expect(tile).toHaveAttribute("data-phase", "opening");
    await expect(tile).toHaveCSS("--light", color);
    await expect(tile.locator(".shrine-chest")).toHaveCSS(
      "animation-name",
      shake,
    );
    await expect(tile.locator(".shrine-chest-lid")).toHaveCSS(
      "animation-name",
      "shrine-lift-lid",
    );
    await expect(tile).toHaveAttribute("data-phase", "open");
  }
  await page.getByRole("button", { name: "Open egg 5", exact: true }).click();
  await expect(tiles.nth(4)).toHaveAttribute("data-phase", "opening");
  await expect(tiles.nth(4)).toHaveCSS("--light", "#58aaff");
  await expect(tiles.nth(4)).toHaveAttribute("data-phase", "open");
  await expect(progress).toHaveText("4 / 10 revealed");
  await page.getByRole("button", { name: "Open egg 10", exact: true }).click();
  await expect(tiles.last()).toHaveAttribute("data-phase", "opening");
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(progress).toHaveText("10 / 10 revealed");
  await expect(tiles.first()).toContainText("New");
  await expect(tiles.nth(4)).toContainText("+5 Dragon Seals");
  await expect(tiles.last()).toContainText("+50 Dragon Seals");
  const names = await tiles.locator("strong").allTextContents();
  await page.getByRole("button", { name: "Replay", exact: true }).click();
  await expect(tiles.locator(".shrine-hatch")).toHaveCount(3);
  await expect(tiles.locator(".shrine-chest")).toHaveCount(7);
  await page.getByRole("button", { name: "Open chest 2", exact: true }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(progress).toHaveText("1 / 10 revealed");
  await expect(tiles.nth(1)).toHaveAttribute("data-phase", "open");
  await expect(tiles.last()).toHaveAttribute("data-phase", "sealed");
  await page.getByRole("button", { name: "Open egg 10", exact: true }).click();
  await expect(progress).toHaveText("2 / 10 revealed");
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(progress).toHaveText("10 / 10 revealed");
  expect(await tiles.locator("strong").allTextContents()).toEqual(names);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(page.locator(".shrine-detail summary")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Pets", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Search pets" });
  await search.fill("Auralis");
  const card = page.locator('[data-pick="auralis"]');
  await card.click();
  await expect(page.getByRole("heading", { name: "Collection only" })).toBeVisible();
  await expect(page.locator(".pet-stage img")).toHaveJSProperty("complete", true);
  await page.keyboard.press("Escape");
  await expect(search).toHaveValue("Auralis");
  await expect(card).toBeFocused();
  await expect(page.locator("[data-pick]")).toHaveCount(1);
});

test("Summon gallery rotates, wraps, pauses and responds to swipe", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await page.goto("/?preview=home");
  await page
    .getByRole("navigation", { name: "Game navigation" })
    .getByRole("button", { name: "Summon", exact: true })
    .click();
  const pet = page.locator("#pet-name");
  const previous = page.getByRole("button", { name: "Previous pet" });
  const next = page.getByRole("button", { name: "Next pet" });
  await expect(pet).toHaveText("Leafwing");
  await page.clock.fastForward(5500);
  await expect(pet).toHaveText("Glimwing");
  await page.getByRole("button", { name: "Pause pet slideshow" }).click();
  await page.clock.fastForward(11000);
  await expect(pet).toHaveText("Glimwing");

  for (const name of ["Leafwing", "Coralfin", "Emberhorn", "Noctyra"]) {
    await previous.click();
    await expect(pet).toHaveText(name);
  }
  await next.click();
  await expect(pet).toHaveText("Emberhorn");
  await previous.click();
  await expect(pet).toHaveText("Noctyra");

  const ring = await page.locator(".prism-shrine .portal").boundingBox();
  await page.mouse.move(ring.x + ring.width * 0.7, ring.y + ring.height * 0.55);
  await page.mouse.down();
  await page.mouse.move(ring.x + ring.width * 0.3, ring.y + ring.height * 0.55);
  await page.mouse.up();
  await expect(pet).toHaveText("Emberhorn");

  await page.getByRole("button", { name: "Resume pet slideshow" }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(
    page.getByRole("button", { name: "Pause pet slideshow" }),
  ).toBeHidden();
  await page.clock.fastForward(11000);
  await expect(pet).toHaveText("Emberhorn");
  await next.click();
  await expect(pet).toHaveText("Coralfin");
});

for (const width of [360, 1280]) {
  test(`Forge, material purchase and Seal Exchange at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/?preview=home");
    const dockShop = page.getByRole("button", { name: "Shop", exact: true });
    await expect(dockShop).toBeVisible();
    const requests = [];
    await page.route("**/api/**", (route) => {
      requests.push(route.request().url());
      return route.abort();
    });
    await dockShop.click();
    await expect(page.getByRole("dialog", { name: "Shop" })).toContainText(
      "Small EXP Berry",
    );
    await expect(page.locator("[data-offer=PET_EXP_BERRY_LARGE]")).toContainText("+2,000 pet EXP");
    await page.getByRole("button", { name: "Forge Supplies" }).click();
    await page.locator("[data-offer=UPGRADE_STONE]").click();
    const purchase = page.getByRole("region", { name: "Purchase details" });
    await expect(purchase).toContainText("20 Gold · 330 Gold left");
    await purchase.getByRole("button", { name: "Increase quantity" }).click();
    await expect(purchase).toContainText("40 Gold · 310 Gold left");
    await purchase.getByRole("button", { name: "Decrease quantity" }).click();
    await purchase.getByRole("button", { name: "Buy", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Received 1 × Upgrade Stone");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Bag", exact: true }).click();
    await page.getByRole("button", { name: /^Items / }).click();
    await expect(page.getByRole("button", { name: "Upgrade Stone" })).toContainText("×1");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Summon", exact: true }).click();
    await expect(page.locator("[data-gold]")).toHaveText("330");
    await page.getByRole("button", { name: "Previous pet" }).click();
    await expect(page.locator("#pet-name")).toHaveText("Coralfin");
    await page.getByRole("button", { name: "Seal Exchange" }).click();
    await page.locator("[data-offer=PRISM_RELIC]").click();
    await expect(purchase).toContainText("Need 70 more Dragon Seals");
    await expect(
      purchase.getByRole("button", { name: "Exchange", exact: true }),
    ).toBeDisabled();
    await purchase.getByRole("button", { name: "Cancel" }).click();
    await page.locator("[data-offer=PET_EXP_BERRY_MEDIUM]").click();
    await purchase
      .getByRole("button", { name: "Exchange", exact: true })
      .click();
    await expect(page.locator(".island-shop-balance")).toContainText("68 Dragon Seals");
    await page.getByRole("button", { name: "Back to Summon" }).click();
    await expect(page.locator("#pet-name")).toHaveText("Coralfin");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Pets", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Pets" })
      .getByRole("button", { name: "Summon", exact: true })
      .click();
    await page.getByRole("button", { name: "Back to Pets" }).click();
    await expect(page.getByRole("dialog", { name: "Pets" })).toBeVisible();
    expect(requests).toEqual([]);
  });
  test(`Preview and replay summons offline at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/?preview=home");
    const shop = page.getByRole("button", { name: "Open Summon", exact: true });
    await expect(shop).toBeVisible();
    const requests = [];
    await page.route("**/api/**", (route) => {
      requests.push(route.request().url());
      return route.abort();
    });
    await shop.click();
    await page.getByRole("button", { name: "Pause pet slideshow" }).click();
    const photo = page.locator(".hero-pet");
    const next = page.getByRole("button", { name: "Next pet" });
    const previous = page.getByRole("button", { name: "Previous pet" });
    const pets = new Set();
    for (let index = 0; index < 10; index++) {
      pets.add(
        await photo.evaluate(async (image) => {
          await image.decode();
          return image.alt;
        }),
      );
      await next.click();
    }
    expect(pets.size).toBe(10);
    for (const name of ["Coralfin", "Emberhorn", "Noctyra"]) {
      await previous.click();
      await expect(page.locator("#pet-name")).toHaveText(name);
    }
    await expect(page.locator(".identity .stars")).toHaveAttribute(
      "aria-label",
      "5 stars",
    );
    await next.click();
    await next.click();
    await expect(page.locator("#pet-name")).toHaveText("Coralfin");
    const rates = page.getByRole("button", { name: "Rates", exact: true });
    await rates.click();
    await expect(
      page.getByRole("row", { name: "5★ 0.3% 0.6% 0.9%", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".shrine-guarantees")).toContainText(
      "Within 80 pulls",
    );
    const back = page.getByRole("button", { name: "Back to shrine" });
    await expect(back).toHaveCSS("color", "rgb(48, 35, 25)");
    await back.hover();
    await expect(back).toHaveCSS("background-color", "rgb(255, 230, 184)");
    await back.click();
    await expect(rates).toBeFocused();
    await page.evaluate(() => {
      Math.random = () => 0.02;
    });
    await page.locator("[data-action=one]").click();
    await expect(page.locator(".shrine-hatch")).toBeVisible();
    await page.getByRole("button", { name: "Open egg 1", exact: true }).click();
    await expect(page.locator(".shrine-face")).toBeVisible();
    await expect(page.locator(".shrine-face")).toContainText("Ashclaw");
    await page.getByText("Replay", { exact: true }).click();
    await page.getByText("Skip", { exact: true }).click();
    await page.getByText("Done", { exact: true }).click();
    await page.evaluate(() => {
      Math.random = () => 0.99;
    });
    await page.locator("[data-action=ten]").click();
    await expect(page.locator(".shrine-card")).toHaveCount(10);
    await expect(page.locator(".shrine-chest")).toHaveCount(10);
    await page.getByText("Skip", { exact: true }).click();
    await expect(
      page.locator(".shrine-face img.gear-icon:visible"),
    ).toHaveCount(10);
    await expect(page.locator('.shrine-card[data-stars="4"]')).toHaveCount(1);
    await page.getByText("Done", { exact: true }).click();
    await expect(page.locator("#balance")).toHaveText("120");
    await page.locator("[data-action=history]").click();
    await expect(page.locator(".shrine-detail summary")).toHaveCount(2);
    await page.keyboard.press("Escape");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await shop.click();
    await page.evaluate(() => {
      Math.random = () => 0;
    });
    await page.locator("[data-action=one]").click();
    await page.getByRole("button", { name: "Open egg 1", exact: true }).click();
    await expect(page.locator(".shrine-hatch")).toHaveCount(0);
    await expect(page.locator(".shrine-card")).toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();
    await page.evaluate(() => {
      const rolls = [0, 0.5, 0];
      Math.random = () => rolls.shift() ?? 0;
      document.querySelector('[data-action="one"]').click();
    });
    await page
      .getByRole("button", { name: "Open chest 1", exact: true })
      .click();
    await expect(
      page.locator('.shrine-card[data-stars="5"] .shrine-face'),
    ).toBeVisible();
    await expect(page.locator('.shrine-card[data-stars="5"]')).toContainText(
      "Prism Relic",
    );
    await expect(page.locator(".shrine-hatch")).toHaveCount(0);
    expect(requests).toEqual([]);
  });
}
