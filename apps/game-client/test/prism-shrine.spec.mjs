import { test, expect } from "@playwright/test";

test("sanctuary signals each rarity before exposing the reward", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?preview=home");
  await page.getByRole("button", { name: "Open Summon", exact: true }).click();
  for (const [tier, roll, ringColor] of [
    [3, 0.99, "rgb(102, 222, 162)"],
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
    const trails = intro.locator(".shrine-intro-trail");
    await expect(trails).toHaveCount(tier);
    await expect(trails.first()).toHaveCSS(
      "--light",
      ["#66dea2", "#b687ff", "#ffbe4b"][tier - 3],
    );
    await expect(intro.locator(".shrine-intro-orbit i").first()).toHaveCSS(
      "border-top-color",
      ringColor,
    );
    await expect(intro.locator(".shrine-intro-orbit i:visible")).toHaveCount(
      tier - 2,
    );
    await expect(intro.locator(".shrine-intro-waves i:visible")).toHaveCount(
      tier - 2,
    );
    const echo = intro.locator(".shrine-intro-apparition");
    if (tier === 5) {
      await expect(echo).toHaveCSS("animation-delay", "2.7s");
    } else {
      await expect(echo).toBeHidden();
    }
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
      await page.getByRole("button", { name: "Skip intro" }).click();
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
  const intro = page.locator(".shrine-intro");
  await expect(intro).toHaveAttribute("data-tier", "5");
  await expect(intro.locator(".shrine-intro-trail")).toHaveCount(10);
  await expect(
    intro.locator(
      '.shrine-intro-trail[data-tier="3"][data-reward-kind="dragon"]',
    ),
  ).toHaveCSS("--light", "#58aaff");
  await expect(
    intro
      .locator('.shrine-intro-trail[data-tier="3"][data-reward-kind="gear"]')
      .first(),
  ).toHaveCSS("--light", "#66dea2");
  await expect(tiles).toHaveCount(0);
  await page.getByRole("button", { name: "Skip intro" }).click();
  const progress = page.locator(".shrine-result-actions output");
  const skip = page.getByRole("button", {
    name: "Skip",
    exact: true,
  });
  const done = page.getByRole("button", { name: "Done", exact: true });
  await expect(tiles.locator(".shrine-chest")).toHaveCount(7);
  await expect(tiles.locator(".shrine-hatch")).toHaveCount(3);
  await expect(tiles.locator(".shrine-face:visible")).toHaveCount(0);
  await expect(page.locator(".shrine-card[data-stars]")).toHaveCount(0);
  await expect(progress).toHaveText("0 / 10 revealed");
  await expect(skip).toBeVisible();
  await expect(done).toBeHidden();
  for (const [position, color] of [
    [2, "#66dea2"],
    [3, "#b687ff"],
    [4, "#ffbe4b"],
  ]) {
    const tile = tiles.nth(position - 1);
    await page
      .getByRole("button", { name: `Open chest ${position}`, exact: true })
      .click();
    await expect(tile).toHaveAttribute("data-phase", "opening");
    await expect(tile).toHaveCSS("--light", color);
    await expect(tile.locator(".shrine-chest")).toHaveCSS(
      "animation-name",
      "shrine-rock",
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
  await expect(done).toBeHidden();
  await skip.click();
  await expect(progress).toHaveText("10 / 10 revealed");
  await expect(skip).toBeHidden();
  await expect(done).toBeFocused();
  await expect(tiles.first()).toContainText("New");
  await expect(tiles.nth(4)).toContainText("+5 Dragon Seals");
  await expect(tiles.last()).toContainText("+50 Dragon Seals");
  const names = await tiles.locator("strong").allTextContents();
  await page.getByRole("button", { name: "Replay", exact: true }).click();
  await expect(tiles.locator(".shrine-hatch")).toHaveCount(3);
  await expect(tiles.locator(".shrine-chest")).toHaveCount(7);
  await expect(done).toBeHidden();
  await page.getByRole("button", { name: "Open chest 2", exact: true }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(progress).toHaveText("1 / 10 revealed");
  await expect(tiles.nth(1)).toHaveAttribute("data-phase", "open");
  await expect(tiles.last()).toHaveAttribute("data-phase", "sealed");
  await page.getByRole("button", { name: "Open egg 10", exact: true }).click();
  await expect(progress).toHaveText("2 / 10 revealed");
  await skip.click();
  await expect(progress).toHaveText("10 / 10 revealed");
  expect(await tiles.locator("strong").allTextContents()).toEqual(names);
  await done.click();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(page.locator(".shrine-detail summary")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Pets", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Search pets" });
  await search.fill("Auralis");
  const card = page.locator('[data-pick="auralis"]');
  await card.click();
  await expect(page.getByRole("dialog", { name: "Auralis" })).toBeVisible();
  await expect(page.locator(".pet-stage img")).toHaveJSProperty(
    "complete",
    true,
  );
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
    await expect(
      page.locator("[data-offer=PET_EXP_BERRY_LARGE]"),
    ).toContainText("+2,000 pet EXP");
    await page.getByRole("button", { name: "Forge Supplies" }).click();
    await page.locator("[data-offer=UPGRADE_STONE]").click();
    const purchase = page.getByRole("region", { name: "Purchase details" });
    await expect(purchase).toContainText("20 Gold · 330 Gold left");
    await purchase.getByRole("button", { name: "Increase quantity" }).click();
    await expect(purchase).toContainText("40 Gold · 310 Gold left");
    await purchase.getByRole("button", { name: "Decrease quantity" }).click();
    await purchase.getByRole("button", { name: "Buy", exact: true }).click();
    await expect(page.getByRole("status")).toContainText(
      "Received 1 × Upgrade Stone",
    );
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Bag", exact: true }).click();
    await page.getByRole("button", { name: /^Items / }).click();
    await expect(
      page.getByRole("button", { name: "Upgrade Stone" }),
    ).toContainText("×1");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Summon", exact: true }).click();
    await expect(page.locator("[data-gold]")).toHaveText("330");
    await page.getByRole("button", { name: "Previous pet" }).click();
    await expect(page.locator("#pet-name")).toHaveText("Coralfin");
    await page.getByRole("button", { name: "Seal Exchange" }).click();
    await page.locator("[data-offer=SUNFORGE_SOVEREIGN_COLLAR]").click();
    await expect(purchase).toContainText("Need 70 more Dragon Seals");
    await expect(
      purchase.getByRole("button", { name: "Exchange", exact: true }),
    ).toBeDisabled();
    await purchase.getByRole("button", { name: "Cancel" }).click();
    await page.locator("[data-offer=PET_EXP_BERRY_MEDIUM]").click();
    await purchase
      .getByRole("button", { name: "Exchange", exact: true })
      .click();
    await expect(page.locator(".island-shop-balance")).toContainText(
      "68 Dragon Seals",
    );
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
    await page.getByRole("button", { name: "Skip intro" }).click();
    await expect(page.locator(".shrine-hatch")).toBeVisible();
    await page.getByRole("button", { name: "Open egg 1", exact: true }).click();
    await expect(page.locator(".shrine-face")).toBeVisible();
    await expect(page.locator(".shrine-face")).toContainText("Ashclaw");
    await page.getByText("Replay", { exact: true }).click();
    await page.getByRole("button", { name: "Skip intro" }).click();
    await page.getByRole("button", { name: "Skip" }).click();
    await page.getByText("Done", { exact: true }).click();
    await page.evaluate(() => {
      Math.random = () => 0.99;
    });
    await page.locator("[data-action=ten]").click();
    await page.getByRole("button", { name: "Skip intro" }).click();
    await expect(page.locator(".shrine-card")).toHaveCount(10);
    await expect(page.locator(".shrine-chest")).toHaveCount(10);
    await page.getByRole("button", { name: "Skip" }).click();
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
      "Prism Warden Crest",
    );
    await expect(page.locator(".shrine-hatch")).toHaveCount(0);
    expect(requests).toEqual([]);
  });
}

for (const count of [1, 10]) {
  test(`holding Esc advances one stage at a time for x${count}`, async ({
    page,
  }) => {
    await page.goto("/?preview=home");
    await page.addStyleTag({
      content:
        ".shrine-intro-scene { animation-play-state: paused !important }",
    });
    await page
      .getByRole("button", { name: "Open Summon", exact: true })
      .click();
    const backdrop = page.locator(".g-dialog-backdrop");
    const waiting = await page
      .locator(count === 1 ? '[data-action="one"]' : '[data-action="ten"]')
      .evaluate((button) => {
        // The preview draw resolves in a microtask. Exercise dismissal before it returns.
        button.click();
        const overlay = document.querySelector(".g-dialog-backdrop");
        overlay.click();
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        );
        return {
          open: overlay.isConnected,
          drawDisabled: button.disabled,
          closeVisible: [...overlay.querySelectorAll("[data-close]")].some(
            (control) => control.getClientRects().length > 0,
          ),
          skipVisible: Boolean(overlay.querySelector(".shrine-skip")),
        };
      });
    expect(waiting).toEqual({
      open: true,
      drawDisabled: true,
      closeVisible: false,
      skipVisible: false,
    });
    const intro = page.getByRole("button", { name: "Skip intro" });
    const progress = page.locator(".shrine-result-actions output");
    const escape = page.locator(".shrine-escape");
    const ring = escape.locator(".shrine-escape-ring");
    const clickBackdrop = () => backdrop.click({ position: { x: 2, y: 2 } });
    await expect(intro).toBeVisible();
    await expect(escape).toBeHidden();
    await expect(backdrop.locator("[data-close]:visible")).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(escape).toBeVisible();
    await expect(intro).toBeVisible();
    await expect(ring).toHaveCSS("stroke-dashoffset", "1px");
    const { x, y, width, height } = await escape.boundingBox();
    expect({ x, y, width, height }).toEqual({
      x: 12,
      y: 12,
      width: 44,
      height: 44,
    });

    if (count === 1) {
      await page.keyboard.down("Escape");
      await expect(progress).toHaveText(`0 / ${count} revealed`);
      await page.keyboard.down("Escape"); // OS auto-repeat after the panel swap.
      await page.keyboard.up("Escape");
    } else {
      await escape.click();
      await expect(intro).toBeVisible();
      await escape.hover();
      await page.mouse.down();
      await expect
        .poll(() => ring.evaluate((path) => path.getAnimations().length))
        .toBe(1);
      await page.mouse.move(2, 2);
      await page.mouse.up();
      await expect(ring).toHaveCSS("stroke-dashoffset", "1px");
      await expect(intro).toBeVisible();
      await escape.click({ delay: 950 });
    }
    await expect(progress).toHaveText(`0 / ${count} revealed`);
    await expect(escape).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Skip", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Done", exact: true }),
    ).toBeHidden();

    await clickBackdrop();
    await expect(escape).toBeVisible();
    await expect(progress).toHaveText(`0 / ${count} revealed`);
    if (count === 1) await escape.click({ delay: 950 });
    else await page.keyboard.press("Escape", { delay: 950 });
    await expect(progress).toHaveText(`${count} / ${count} revealed`);
    await expect(escape).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Skip", exact: true }),
    ).toBeHidden();
    await clickBackdrop();
    await page.keyboard.press("Escape");
    await expect(progress).toHaveText(`${count} / ${count} revealed`);
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(backdrop).toHaveCount(0);
  });
}

test("a failed summon restores dismissal immediately", async ({ page }) => {
  await page.goto("/?preview=home");
  await page.evaluate(async () => {
    const { demoEquipment } = await import("/src/team/pet-equipment.ts");
    const store = demoEquipment();
    const [gear] = await store.list();
    store.replace(
      Array.from({ length: 60 }, (_, i) => ({ ...gear, id: "gear-" + i })),
    );
  });
  await page.reload();
  await page.getByRole("button", { name: "Open Summon", exact: true }).click();
  await page.locator('[data-action="one"]').click();
  const failure = page.getByRole("dialog", { name: "Equipment bag full" });
  await expect(failure).toBeVisible();
  await expect(failure.locator(".shrine-skip")).toHaveCount(0);
  await failure.getByRole("button", { name: "Close", exact: true }).click();
  await expect(failure).toHaveCount(0);
});

test.describe("touch controls", () => {
  test.use({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });

  test("one tap on each Skip button advances the summon", async ({ page }) => {
    await page.goto("/?preview=home");
    await page.addStyleTag({
      content:
        ".shrine-intro-scene { animation-play-state: paused !important }",
    });
    await page.getByRole("button", { name: "Open Summon", exact: true }).tap();
    await page.locator('[data-action="ten"]').tap();
    await page.getByRole("button", { name: "Skip intro", exact: true }).tap();
    const escape = page.locator(".shrine-escape");
    const progress = page.locator(".shrine-result-actions output");
    await expect(escape).toBeHidden();
    await expect(progress).toHaveText("0 / 10 revealed");
    await page.getByRole("button", { name: "Skip", exact: true }).tap();
    await expect(progress).toHaveText("10 / 10 revealed");
    await expect(escape).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Done", exact: true }),
    ).toBeVisible();
  });

  test("tapping the backdrop shows the corner control and a touch hold skips", async ({
    page,
  }) => {
    await page.goto("/?preview=home");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.getByRole("button", { name: "Open Summon", exact: true }).tap();
    await page.locator('[data-action="ten"]').tap();
    const escape = page.getByRole("button", { name: "Hold to skip" });
    const progress = page.locator(".shrine-result-actions output");
    await expect(progress).toHaveText("0 / 10 revealed");
    await expect(escape).toBeHidden();
    await page.locator(".g-dialog-backdrop").tap({ position: { x: 2, y: 2 } });
    await expect(escape).toBeVisible();
    await escape.tap();
    await expect(progress).toHaveText("0 / 10 revealed");
    const { x, y, width, height } = await escape.boundingBox();
    expect({ x, y }).toEqual({ x: 12, y: 12 });
    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: x + width / 2, y: y + height / 2 }],
    });
    await expect(progress).toHaveText("10 / 10 revealed");
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect(escape).toBeHidden();
  });
});

for (const width of [360, 1280]) {
  test(`Shrine v6 lists all set pieces and odds at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/?preview=home");
    await page
      .getByRole("button", { name: "Open Summon", exact: true })
      .click();
    await page.getByRole("button", { name: "Rates", exact: true }).click();
    await page.getByText("Individual reward chances").click();
    const rates = page.locator(".shrine-rates");
    await expect(rates.locator(".shrine-gear-set")).toHaveCount(13);
    await expect(rates.locator(".gear-icon")).toHaveCount(39);
    await expect(rates).toContainText("0.0667% each");
    await expect(rates).not.toContainText("Prism Relic");
    const set = rates.locator('[data-set="PRISM_WARDEN"]');
    await set.locator("summary").click();
    await expect(set).toContainText("6 Mana");
    expect(
      await rates.locator(".gear-icon").evaluateAll(async (images) => {
        await Promise.all(images.map((img) => img.decode()));
        return new Set(images.map((img) => img.src)).size;
      }),
    ).toBe(39);
    expect(await rates.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
  });
}

test("legacy preview keeps enhanced equipped copies and shop offers exact set pieces", async ({
  page,
}) => {
  await page.goto("/?preview=home");
  await page.evaluate(() =>
    sessionStorage.setItem(
      "gemora.preview.inventory.v1",
      JSON.stringify({
        stones: 9,
        scales: 1,
        items: [
          {
            id: "old",
            name: "Fang Charm",
            itemCode: "FANG_CHARM",
            level: 2,
            equippedSpecies: "gem",
            equipSlot: 2,
          },
        ],
      }),
    ),
  );
  await page.reload();
  await page.getByRole("button", { name: "Shop", exact: true }).click();
  const saved = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem("gemora.preview.inventory.v1")),
  );
  expect(saved).toMatchObject({
    stones: 9,
    scales: 1,
    items: [
      {
        id: "old",
        itemCode: "FROSTFIN_CREST",
        level: 2,
        equippedSpecies: "gem",
        equipSlot: 2,
        bonus: { atkFlat: 18, critRateBp: 360 },
      },
    ],
  });
  await expect(
    page.locator('[data-offer="PRISM_RELIC"], [data-offer="FANG_CHARM"]'),
  ).toHaveCount(0);
  await page.locator('[data-offer="HONEYBLOOM_BRACER"]').click();
  await page.getByRole("button", { name: "Exchange", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Received 1 × Honeybloom Bracer",
  );
  await expect(page.locator(".island-shop-balance")).toContainText(
    "20 Dragon Seals",
  );
});
