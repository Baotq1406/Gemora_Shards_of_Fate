import { test, expect } from "@playwright/test";

test("PC island keeps building entrances reachable across screen sizes", async ({ browser, baseURL }) => {
  for (const hasTouch of [false, true]) {
    const context = await browser.newContext({ baseURL, hasTouch, viewport: { width: 1280, height: 720 } });
    try {
      const page = await context.newPage();
      await page.goto("/?preview=home");
      await expect(page.locator(".h-home")).toHaveAttribute("data-layout", "panorama");
      const island = page.locator(".h-island");
      if (hasTouch) {
        await expect(island).toHaveCSS("background-image", /base-v4\.webp/);
        await expect(page.locator(".h-bag img")).toBeVisible();
        continue;
      }
      for (const [width, height] of [[1024, 768], [1280, 720], [1366, 768], [1915, 949], [1920, 1080], [2560, 1080], [3840, 1080]]) {
        await page.setViewportSize({ width, height });
        await expect(island).toHaveCSS("background-image", /base-v4\.webp/);
        const plane = await island.boundingBox();
        expect(plane.width / plane.height).toBeCloseTo(1671 / 941, 3);
        await expect(page.locator(".h-arena .h-sign")).toContainText("Coming soon");
        await expect(page.locator(".h-bag img")).toBeVisible();
        const blocked = await page.locator(".h-landmark").evaluateAll(buttons => buttons.filter(button => {
          const { x, y, width, height } = button.getBoundingClientRect();
          const sign = button.querySelector(".h-sign").getBoundingClientRect();
          return [[x + width / 2, y + height * .24], [sign.x + sign.width / 2, sign.y + sign.height / 2]]
            .some(([px, py]) => !button.contains(document.elementFromPoint(px, py)));
        }).map(button => button.dataset.info));
        expect(blocked, `${width}x${height}`).toEqual([]);
      }
    } finally {
      await context.close();
    }
  }
});

test("landmarks, collection previews and bag to forge", async ({
  page,
}, info) => {
  const mutations = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") mutations.push(r.url());
  });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/?preview=home");
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((i) => i.decode().catch(() => {})),
    );
  });
  await expect(page.locator(".h-landmark")).toHaveCount(5);
  await expect(page.locator(".h-home")).toHaveAttribute(
    "data-layout",
    "panorama",
  );
  await expect(page.locator(".h-bridges image")).toHaveCount(0);
  await expect(page.locator(".h-dock").getByRole("button")).toHaveText([
    "Shop",
    "Events",
    "Summon",
    "Guide",
    "Bag",
  ]);
  await page.screenshot({
    path: info.outputPath("home-landmarks-desktop.png"),
  });
  await page.getByRole("button", { name: "Pets", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading",{name:"Equipment"})).toBeVisible();
  await dialog.locator('[data-slot="1"]').click();
  await dialog.getByRole("button",{name:/Wind Feather/}).click();
  await expect(dialog.locator(".pet-stats")).toContainText("100 → 112");
  await dialog.locator('[data-pick="coralfin"]').click();
  await expect(dialog.locator('[data-position="0"]')).toContainText("Gem");
  await dialog.locator('[data-position="1"]').click();
  await dialog.locator('[data-pick="coralfin"]').click();
  await dialog.getByRole("button",{name:"Save changes"}).click();
  await expect(dialog.getByRole("status")).toHaveText("Changes saved.");
  await dialog.locator('[data-slot="1"]').click();
  await dialog.getByRole("button",{name:/Wind Feather/}).click();
  await page.keyboard.press("Escape");
  await dialog.getByRole("button",{name:"Discard changes",exact:true}).click();
  await page.getByRole("button",{name:"Pets",exact:true}).click();
  await expect(page.locator('[data-slot="1"]')).toContainText('Wind Feather');
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Pets", exact: true }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Bag", exact: true }).click();
  await page.getByRole("button", { name: /^Items / }).click();
  await expect(page.locator(".inventory-slot")).toHaveCount(30);
  await expect(page.getByRole("button", { name: "Go to Forge" })).toHaveCount(0);
  await page.getByRole("button", { name: /^Equipment / }).click();
  await page.getByRole("button", { name: "Ruby Lens" }).click();
  await page.getByRole("button", { name: "Go to Forge" }).click();
  await expect(page.getByRole("heading", {name: "Forge", exact:true})).toBeVisible();
  await expect(page.locator(".inventory-inspect h3")).toHaveText("Ruby Lens");
  await page.getByRole("button", {name: "Dismantle", exact:true}).click();
  await page.getByRole("button", {name: "Cancel", exact:true}).click();
  await expect(page.getByRole("button", {name: "Ruby Lens", exact:true})).toHaveCount(1);
  await page.screenshot({ path: info.outputPath("home-forge-desktop.png") });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Arena PvP", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("PvP is coming soon");
  await page.keyboard.press("Escape");
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 932, height: 430 });
  await expect(page.locator(".h-home")).toHaveAttribute("data-layout", "route");
  await expect(page.locator(".h-bridges image")).toHaveCount(4);
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(page.locator(".h-bridges image")).toHaveCount(0);
  await expect(page.locator(".h-scene")).toHaveJSProperty("scrollTop", 0);
  await page.setViewportSize({ width: 390, height: 844 });
  const dock = page.getByRole("navigation", { name: "Game navigation" });
  await expect(dock.getByRole("button")).toHaveText([
    "Shop",
    "Events",
    "Summon",
    "Guide",
    "Bag",
  ]);
  for (const [label, feature] of [
    ["Shop", "Shop"],
    ["Events", "7-Day Check-in"],
  ]) {
    const tab = dock.getByRole("button", { name: label, exact: true });
    await tab.click();
    const dialog = page.getByRole("dialog", { name: label, exact: true });
    await expect(dialog.getByRole("heading", { name: feature })).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(tab).toBeFocused();
  }
  await dock.getByRole("button", { name: "Summon", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Summon" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator(".map-tools").getByRole("button", { name: "Mail", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Mail" })).toContainText(
    "Your mailbox is empty in this preview.",
  );
  await page.keyboard.press("Escape");
  await page.screenshot({
    path: info.outputPath("home-landmarks-mobile.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Bag", exact: true }).click();
  await page.screenshot({ path: info.outputPath("home-bag-mobile.png") });
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Adventure PvE", exact: true })
    .click();
  await expect(page.locator(".d-campaign")).toBeVisible();
  expect(mutations).toEqual([]);
});

test("home landmark hover, touch and upgrade dialog keyboard loop", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/?preview=home");
  const portal = page.locator(".h-portal");
  await portal.locator(".h-hit").hover({ position: { x: 150, y: 180 } });
  await expect
    .poll(() =>
      portal
        .locator(".h-building")
        .evaluate((el) => getComputedStyle(el).transform),
    )
    .not.toBe("none");
  await page.mouse.move(5, 90);
  await expect
    .poll(() =>
      portal
        .locator(".h-building")
        .evaluate((el) => getComputedStyle(el).transform),
    )
    .toBe("none");
  await page.getByRole("button", { name: "Pets", exact: true }).click();
  await page.getByRole("button", { name: "Close", exact: true }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator('[data-slot="3"]')).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Close", exact: true }),
  ).toBeFocused();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const mobile = await context.newPage();
  await mobile.goto(new URL("/?preview=home", baseURL).href);
  await mobile.getByRole("button", { name: "Bag", exact: true }).tap();
  await expect(
    mobile.getByRole("heading", { name: "Bag", exact: true }),
  ).toBeVisible();
  await mobile.getByRole("button", { name: "Close", exact: true }).tap();
  await mobile.locator(".h-pets .h-sign").tap();
  await expect(
    mobile.getByRole("heading", { name: "Pets", exact: true }),
  ).toBeVisible();
  await mobile.getByRole("button", { name: "Close", exact: true }).tap();
  await mobile.locator(".h-practice .h-sign").tap();
  await expect(mobile).toHaveURL(/\/practice$/);
  await expect(mobile.locator("#b-board [data-cell]")).toHaveCount(49);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await expect(page.locator("#b-board [data-cell]")).toHaveCount(49);
  await context.close();
});
test("a swipe on an island scrolls the map and Practice returns to the same place", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 740 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  try {
    await page.goto(new URL("/?preview=home", baseURL).href);
    const scene = page.locator(".h-scene");
    const portal = await page.locator(".h-portal .h-sign").boundingBox();
    const x = Math.round(portal.x + portal.width / 2);
    const y = Math.round(portal.y + portal.height / 2);
    const touch = await context.newCDPSession(page);
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    for (const delta of [25, 55, 90, 130]) {
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y - delta }],
      });
    }
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect
      .poll(() => scene.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(40);
    await expect(page).toHaveURL(/preview=home/);
    await expect(
      page.locator('.h-bridges image[href$="dragon-bridge-diagonal.webp"]'),
    ).toHaveCount(4);
    const arena = page.locator(".h-arena .h-sign");
    await arena.scrollIntoViewIfNeeded();
    expect(
      (await arena.boundingBox()).y + (await arena.boundingBox()).height,
    ).toBeLessThanOrEqual((await page.locator(".h-dock").boundingBox()).y);
    const practice = page.locator(".h-practice .h-sign");
    await practice.scrollIntoViewIfNeeded();
    await practice.evaluate((el) =>
      el.addEventListener(
        "click",
        () => {
          sessionStorage.setItem(
            "testPracticeDeparture",
            String(document.querySelector(".h-scene").scrollTop),
          );
        },
        { once: true },
      ),
    );
    await practice.tap();
    await page.waitForURL("**/practice");
    const before = await page.evaluate(() =>
      Number(sessionStorage.getItem("testPracticeDeparture")),
    );
    await page.getByRole("link", { name: "Back to island" }).tap();
    await expect(page).toHaveURL(/preview=home/);
    await expect
      .poll(() => scene.evaluate((el) => el.scrollTop))
      .toBeCloseTo(before, 0);
  } finally {
    await context.close();
  }
});
