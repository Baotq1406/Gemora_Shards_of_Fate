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
  await expect(dialog.locator('[data-slot]')).toHaveCount(0);
  await dialog.locator('[data-pick="gem"]').click();
  await dialog.locator('[data-slot="1"]').click();
  await page.locator('.gear-results').getByRole('button',{name:/Cloudtuft Bracer/}).click();
  await expect(page.locator('.gear-compare')).toContainText(/100.*103/);
  await page.locator('[data-apply]').click();
  await expect(page.locator('[data-slot="1"]')).toContainText('Cloudtuft Bracer');
  await dialog.locator('[data-slot="1"]').click();
  await page.getByRole("button", { name: "Open Forge" }).click();
  const forge = page.getByRole("dialog", { name: "Forge" });
  await expect(forge.locator(".inventory-inspect h3")).toHaveText("Cloudtuft Bracer");
  await expect(forge.getByRole("button", { name: "Enhance", exact: true }))
    .toHaveAttribute("aria-pressed", "true");
  await forge.getByRole("button", { name: "Back to equipment" }).click();
  await expect(page.locator(".equipment-picker")).toContainText("Gem · Slot 1");
  await page.keyboard.press("Escape");
  await expect(dialog.locator('[data-slot="1"]')).toBeFocused();
  await page.locator('[data-level]').click();
  await page.locator('[data-plus="0"]').click();
  await page.locator('[data-use]').click();
  await expect(page.locator('.pet-identity')).toContainText('Level 2');
  await page.locator('[data-back]').click();
  await page.locator('[data-team]').click();
  await page.locator('[data-position="1"]').click();
  await page.locator('[data-pick="coralfin"]').click();
  await page.getByRole('button',{name:'Save team'}).click();
  await expect(page.locator('[data-pick="coralfin"]')).toContainText('Reserve 1');
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"Pets",exact:true}).click();
  await page.locator('[data-pick="gem"]').click();
  await expect(page.locator('[data-slot="1"]')).toContainText('Cloudtuft Bracer');
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Pets", exact: true }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Bag", exact: true }).click();
  await page.getByRole("button", { name: /^Items / }).click();
  await expect(page.locator(".inventory-slot")).toHaveCount(30);
  await expect(page.getByRole("button", { name: "Go to Forge" })).toHaveCount(0);
  await page.getByRole("button", { name: /^Equipment / }).click();
  await expect(page.locator(".inventory-slot")).toHaveCount(60);
  await page.getByRole("button", { name: "Frostfin Bracer" }).click();
  await page.getByRole("button", { name: "Go to Forge" }).click();
  await expect(page.getByRole("heading", {name: "Forge", exact:true})).toBeVisible();
  await expect(page.locator(".inventory-inspect h3")).toHaveText("Frostfin Bracer");
  await page.getByRole("button", {name: "Dismantle", exact:true}).click();
  await page.getByRole("button", {name: "Cancel", exact:true}).click();
  await expect(page.getByRole("button", {name: "Frostfin Bracer", exact:true})).toHaveCount(1);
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

test("mobile Bag retains the last selected copy and Forge shows its upgrade costs", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const bonus = { atkFlat: 20, hpFlat: 0, speedFlat: 0, critRateBp: 500, critDamageBp: 0, dodgeRateBp: 0 };
    sessionStorage.setItem("gemora.preview.inventory.v1", JSON.stringify({
      stones: 1,
      items: Array.from({ length: 60 }, (_, index) => ({
        id: "charm-" + index, itemCode: "FROSTFIN_CREST",
        name: index === 59 ? "Last Frostfin Crest" : "Frostfin Crest",
        bonus, baseBonus: bonus, level: 0, equippedSpecies: null, equipSlot: null,
      })),
    }));
  });
  await page.goto("/?preview=home");
  await page.getByRole("button", { name: "Bag", exact: true }).click();
  const bag = page.getByRole("dialog", { name: "Bag", exact: true });
  const grid = bag.getByRole("group", { name: "Equipment slots" });
  await expect(bag.getByRole("button", { name: "Equipment 60/60" })).toBeVisible();
  const last = grid.getByRole("button", { name: "Last Frostfin Crest", exact: true });
  await last.click();
  await expect(last).toHaveAttribute("aria-pressed", "true");
  expect(await grid.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await bag.getByRole("button", { name: "Go to Forge" }).click();
  const forge = page.getByRole("dialog", { name: "Forge", exact: true });
  await expect(forge.locator("footer")).toContainText("Equipment 60/60");
  await forge.getByRole("button", { name: "Enhance", exact: true }).click();
  await expect(forge.getByRole("heading", { name: "Last Frostfin Crest" })).toBeVisible();
  await expect(forge.locator(".inventory-enhancement b")).toHaveText([
    /^\+20 ATK/,
    /^\+22 ATK/,
  ]);
  await expect(forge.locator(".inventory-yield")).toContainText("1 / 1");
  await forge.getByRole("button", { name: "Enhance to +1" }).click();
  await expect(forge.getByRole("heading", { name: "Last Frostfin Crest +1" })).toBeVisible();
  await expect(forge.getByRole("button", { name: "Enhance to +2" })).toBeDisabled();
  expect(await forge.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

for (const [width, height] of [[360, 640], [390, 844], [676, 876], [1280, 900]]) {
  test(`equipment rows and slot actions fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      const items = Array.from({ length: 11 }, (_, index) => ({
        id: "item-" + index,
        itemCode: "FROSTFIN_CREST",
        name: index === 0 ? "Frostfin Crest of the Emerald Forest Guardian" : "Frostfin Crest",
        level: index === 0 ? 9 : 0,
        equippedSpecies: index === 1 ? "gem" : null,
        equipSlot: index === 1 ? 3 : null,
        bonus: { atkFlat: 30, hpFlat: 160, speedFlat: 12, critRateBp: 500, critDamageBp: 2500, dodgeRateBp: 200 },
      }));
      sessionStorage.setItem("gemora.preview.inventory.v1", JSON.stringify({ items, stones: 0 }));
    });
    await page.goto("/?preview=home");
    await page.getByRole("button", { name: "Pets", exact: true }).click();
    await page.locator('[data-pick="emberhorn"]').click();
    const slot = page.locator('[data-slot="1"]');
    await slot.click();

    const picker = page.getByRole("dialog", { name: "Choose equipment" });
    const rows = picker.locator(".gear-option");
    const apply = picker.locator("[data-apply]");
    const search = picker.getByRole("searchbox", { name: "Search" });
    await expect(rows).toHaveCount(11);
    await expect(rows.first()).toContainText("+9");
    await expect(rows.first()).toContainText("Bag");
    await expect(rows.nth(1)).toContainText("Gem · Slot 3");
    await expect(apply).toHaveText("Equip");
    await expect(apply).toBeDisabled();
    await expect(picker.locator(".gear-selection")).toContainText("Select equipment for Emberhorn");
    expect(await rows.evaluateAll(options => options.every(option => {
      const card = option.getBoundingClientRect();
      const stats = option.querySelector(".gear-option-stats").getBoundingClientRect();
      return card.height >= 64 && stats.height > 0 && stats.top >= card.top &&
        stats.bottom < card.bottom && option.scrollWidth <= option.clientWidth;
    }))).toBe(true);
    expect(await picker.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);

    await search.fill("missing");
    await expect(picker.getByText("No matching equipment.")).toBeVisible();
    await search.fill("Emerald");
    await expect(rows).toHaveCount(1);
    await rows.first().click();
    await expect(rows.first()).toHaveAttribute("aria-pressed", "true");
    await expect(apply).toBeEnabled();
    const details = picker.locator(".gear-details");
    if (height < 760) {
      await expect(details).not.toHaveAttribute("open", "");
      await details.locator("summary").click();
    }
    await expect(details.getByText("Crit DMG", { exact: false })).toBeVisible();
    await expect(apply).toBeInViewport();
    await apply.click();
    await expect(slot).toContainText("Frostfin Crest");

    await slot.click();
    await expect(picker.locator(".gear-current")).toHaveText("Current");
    await expect(picker.locator(".gear-selection")).toContainText("Currently equipped");
    await expect(apply).toBeDisabled();
    await picker.getByRole("button", { name: "Leave slot empty" }).click();
    await expect(apply).toHaveText("Unequip");
    await expect(picker.locator(".gear-selection")).toContainText("moves to the bag");
    await apply.click();
    await expect(picker).toBeHidden();
  });
}

test("mobile Pets allows swaps at capacity and restores focus on Back", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const zero = { atkFlat: 0, hpFlat: 0, speedFlat: 0, critRateBp: 0, critDamageBp: 0, dodgeRateBp: 0 };
    const piece = (id, name, pet, speedFlat) => ({
      id, name, itemCode: "CLOUDTUFT_BRACER", equippedSpecies: pet, equipSlot: pet ? 1 : null,
      bonus: { ...zero, speedFlat },
    });
    sessionStorage.setItem("gemora.preview.inventory.v1", JSON.stringify({
      items: [
        piece("gem", "Gem Feather", "gem", 12),
        piece("leafwing", "Leafwing Feather", "leafwing", 18),
        ...Array.from({ length: 60 }, (_, i) => piece("bag-" + i, "Spare Feather", null, 4)),
      ],
      stones: 1,
    }));
  });
  await page.goto("/?preview=home");
  await page.getByRole("button", { name: "Pets", exact: true }).click();
  const card = page.locator('[data-pick="gem"]');
  await card.click();
  const slot = page.locator('[data-slot="1"]');
  await slot.click();
  const picker = page.getByRole("dialog", { name: "Choose equipment" });
  await picker.getByRole("button", { name: "Next", exact: true }).click();
  await expect(picker.locator(".gear-option")).toHaveCount(20);
  expect(await picker.locator(".gear-results").evaluate(el => el.scrollTop)).toBe(0);
  await picker.getByRole("button", { name: "Previous", exact: true }).click();
  await picker.getByRole("button", { name: "Leave slot empty" }).click();
  await expect(picker.getByRole("button", { name: "Unequip" })).toBeDisabled();
  await expect(picker.locator(".gear-compare")).toContainText("60/60 used");
  await picker.getByRole("combobox", { name: "Location" }).selectOption("worn");
  await picker.getByRole("searchbox", { name: "Search" }).fill("Leafwing");
  await expect(picker.locator(".gear-results button")).toHaveCount(1);
  await picker.getByRole("button", { name: /Leafwing Feather/ }).click();
  await expect(picker.locator(".gear-compare")).toContainText(/112.*118/);
  expect(await picker.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await picker.getByRole("button", { name: "Swap", exact: true }).click();
  await expect(slot).toContainText("Leafwing Feather");
  await slot.click();
  await picker.getByRole("button", { name: "Open Forge" }).click();
  const forge = page.getByRole("dialog", { name: "Forge" });
  await forge.getByRole("button", { name: "Enhance to +1" }).click();
  await expect(forge.locator(".inventory-inspect h3")).toHaveText("Leafwing Feather +1");
  await forge.getByRole("button", { name: "Back to equipment" }).click();
  await expect(picker.locator(".gear-compare")).toContainText("Leafwing Feather +1");
  await page.keyboard.press("Escape");
  await expect(slot).toContainText("Leafwing Feather +1");
  await page.keyboard.press("Escape");
  await expect(card).toBeFocused();
  await page.locator('[data-pick="leafwing"]').click();
  await expect(slot).toContainText("Gem Feather");
  expect(errors).toEqual([]);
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
  await expect(page.locator('.pet-card').last()).toBeFocused();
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
  await expect(mobile).toHaveURL(/\/practice\?preview=board$/);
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
    await page.waitForURL(/\/practice\?preview=board$/);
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
