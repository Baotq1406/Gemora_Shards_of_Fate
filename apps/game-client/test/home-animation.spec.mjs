import { test, expect } from "@playwright/test";

test("PC lobby companions animate, pause for dialogs and remember the motion setting", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/?preview=home");
  await expect(page.locator("[data-companion]:visible")).toHaveCount(4);
  await expect(page.locator("[data-companion][data-ready]")).toHaveCount(4);
  const gem = page.locator('[data-companion="crystal"]');
  await expect.poll(() => gem.getAttribute("data-frame")).not.toBe("0");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.locator("#app")).toHaveAttribute("inert", "");
  const paused = await gem.getAttribute("data-frame");
  await page.waitForTimeout(650);
  await expect(gem).toHaveAttribute("data-frame", paused);
  await page.getByRole("checkbox", { name: /Lobby animations/ }).uncheck();
  await page.keyboard.press("Escape");
  await expect(gem).toHaveAttribute("data-frame", "0");
  await page.reload();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: /Lobby animations/ }),
  ).not.toBeChecked();
  await page.getByRole("checkbox", { name: /Lobby animations/ }).check();
  await page.keyboard.press("Escape");
  await expect(gem).toHaveAttribute("data-ready", "true");
  await expect.poll(() => gem.getAttribute("data-frame")).not.toBe("0");
  await page
    .getByRole("button", { name: "Adventure PvE", exact: true })
    .click();
  await expect(page.locator(".d-campaign")).toBeVisible();
  await page.goBack();
  await expect(page.locator("[data-companion][data-ready]")).toHaveCount(4);
  await expect.poll(() => gem.getAttribute("data-frame")).not.toBe("0");
});

test("reduced motion, failed atlases and offscreen creatures keep a usable still", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 960 });
  const atlases = [];
  page.on("request", (request) => {
    if (/animated\/\w+-v1(?:-small)?\.webp/.test(request.url()))
      atlases.push(request.url());
  });
  await page.goto("/?preview=home");
  const gem = page.locator('[data-companion="crystal"]');
  await expect(gem.locator("img")).toBeVisible();
  expect(atlases).toHaveLength(0);
  const atlasUrl = /\/animated\/crystal-v1(?:-small)?\.webp/;
  await page.route(atlasUrl, (route) => route.abort());
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(() => atlases.length).toBeGreaterThan(0);
  await expect(gem.locator("img")).toBeVisible();
  await expect(gem).not.toHaveAttribute("data-ready");
  await page.unroute(atlasUrl);
  await page.setViewportSize({ width: 360, height: 340 });
  await page.reload();
  await expect(page.locator("[data-companion]:visible")).toHaveCount(1);
  await expect(gem).not.toHaveAttribute("data-ready");
  await gem.scrollIntoViewIfNeeded();
  await expect(gem).toHaveAttribute("data-ready", "true");
  await expect
    .poll(() => gem.getAttribute("data-frame"), { timeout: 7000 })
    .not.toBe("0");
});

test("responsive layouts keep companions separate from signs and navigation reachable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [
    [320, 932],
    [360, 640],
    [390, 844],
    [430, 932],
    [700, 800],
    [768, 1024],
    [1024, 768],
    [1099, 768],
    [1100, 768],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/?preview=home");
    await page.locator(".h-island").waitFor();
    await page.evaluate(() => document.fonts.ready);
    const issues = await page.evaluate(() => {
      const bad = [];
      const pets = [...document.querySelectorAll("[data-companion]")]
        .filter((e) => e.getClientRects().length > 0)
        .map((e) => e.getBoundingClientRect());
      const signs = [...document.querySelectorAll(".h-sign")].map((e) =>
        e.getBoundingClientRect(),
      );
      if (innerWidth < 900) {
        document.querySelectorAll(".h-bridges g").forEach((bridge, i) => {
          const matrix = bridge.getScreenCTM();
          const entry = new DOMPoint(259, 181).matrixTransform(matrix);
          const sign = signs[i];
          if (Math.abs(entry.x - (sign.left + sign.width / 2)) > 1)
            bad.push("bridge entrance off center");
          // Crown tips in the diagonal sprite, measured in its source coordinates.
          for (const tip of [new DOMPoint(118, 70), new DOMPoint(436, 23)]) {
            if (tip.matrixTransform(matrix).y < sign.bottom + 4)
              bad.push("sign covers a bridge post");
          }
        });
      }
      const overlap = (a, b) =>
        a.left < b.right &&
        a.right > b.left &&
        a.top < b.bottom &&
        a.bottom > b.top;
      if (document.documentElement.scrollWidth > innerWidth)
        bad.push("horizontal overflow");
      if (document.documentElement.scrollHeight > innerHeight + 1)
        bad.push("outer page scroll");
      for (const pet of pets) {
        if (pet.left < 0 || pet.right > innerWidth)
          bad.push("clipped companion");
        if (signs.some((sign) => overlap(pet, sign)))
          bad.push("companion overlaps a sign");
      }
      for (let i = 0; i < pets.length; i++)
        for (let j = i + 1; j < pets.length; j++)
          if (overlap(pets[i], pets[j])) bad.push("companions overlap");
      const dock = document.querySelector(".h-dock").getBoundingClientRect();
      if (dock.top < 0 || dock.bottom > innerHeight)
        bad.push("dock outside viewport");
      return bad;
    });
    expect(issues, `${width}x${height}`).toEqual([]);
    for (const name of ["Pets", "Forge", "Arena PvP"]) {
      await page
        .getByRole("button", { name, exact: true })
        .locator(".h-sign")
        .click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
    }
    await page.getByRole("button", { name: "Bag", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Bag", exact: true }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
  }
});
