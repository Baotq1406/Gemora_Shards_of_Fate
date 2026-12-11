import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import pg from "pg";

const root = "/api/v1/";
const summonPath = "players/me/economy/summon";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const post = (page, path, data) =>
  page.request.post(root + path, {
    data,
    headers: { Origin: test.info().project.use.baseURL },
  });
const read = async (page, path) => {
  const res = await page.request.get(root + "players/me/" + path);
  expect(res.ok()).toBe(true);
  return res.json();
};

for (const [count, width, failure] of [
  [1, 1280, "response"],
  [10, 390, "refresh"],
]) {
  test(`account x${count} resumes after lost ${failure} and persists on a second device`, async ({
    page,
    browser,
    baseURL,
  }) => {
    test.skip(!process.env.TEST_DATABASE_URL, "Requires isolated PostgreSQL");
    const db = new pg.Client({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    await db.connect();
    const suffix = randomUUID().slice(0, 8);
    const credentials = {
      email: `shrine-${suffix}@example.test`,
      password: "Forest journey 2026!",
    };
    let userId, device;
    try {
      const registration = await post(page, "auth/register", credentials);
      expect(registration.status()).toBe(201);
      userId = (await registration.json()).user.id;
      expect((await post(page, "auth/login", credentials)).ok()).toBe(true);
      expect(
        (
          await post(page, "players/me/onboarding", {
            playerName: "Draw" + suffix,
          })
        ).ok(),
      ).toBe(true);
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/home");
      await button(page, "Events").click();
      await button(page, "Claim Day 1").click();
      await expect(page.locator(".check-in-day").first()).toContainText(
        "Claimed",
      );
      await page.keyboard.press("Escape");
      const { player } = await read(page, "home");
      if (count === 10) {
        await db.query(
          'UPDATE "InventoryStack" SET quantity=100 WHERE "profileId"=$1 AND "itemCode"=$2',
          [player.id, "RAINBOW_GACHA_EGG"],
        );
      }
      // Ensure the single draw exercises the new-pet path regardless of the RNG.
      await db.query(
        'INSERT INTO "PlayerBannerState" ("profileId","bannerPool","pullsSince5") VALUES ($1,$2,79)',
        [player.id, "prism-shrine"],
      );
      await page.reload();
      const before = await read(page, "inventory");
      await button(page, "Open Summon").click();
      await expect(page.locator("#balance")).toHaveText(String(10 * count));
      const keys = [];
      page.on("request", (req) => {
        if (req.url().endsWith("/" + summonPath) && req.method() === "POST")
          keys.push(req.postDataJSON().requestKey);
      });
      let original;
      await page.route(
        "**/" + summonPath,
        async (route) => {
          const response = await route.fetch();
          expect(response.status()).toBe(200);
          original = await response.json();
          if (failure === "response") await route.abort();
          else await route.fulfill({ response });
        },
        { times: 1 },
      );
      if (failure === "refresh")
        await page.route("**/players/me/home", (route) => route.abort(), {
          times: 1,
        });
      await page
        .locator(count === 1 ? '[data-action="one"]' : '[data-action="ten"]')
        .click();
      await expect(
        page.getByText("Connection interrupted.", { exact: false }),
      ).toBeVisible();
      await page.reload();
      await button(page, "Summon").click();
      const replayResponse = page.waitForResponse((res) =>
        res.url().endsWith("/" + summonPath),
      );
      await page
        .getByRole("button", { name: new RegExp("Resume x" + count + "$") })
        .click();
      expect(await (await replayResponse).json()).toEqual(original);
      await button(page, "Skip").click();
      const names = await page.locator(".shrine-card strong").allTextContents();
      await button(page, "Replay").click();
      await button(page, "Skip").click();
      expect(
        await page.locator(".shrine-card strong").allTextContents(),
      ).toEqual(names);
      await button(page, "Done").click();
      await expect(page.locator("#balance")).toHaveText("0");
      expect(keys).toEqual([keys[0], keys[0]]);
      expect(original.pulls).toHaveLength(count);
      expect(original.pulls.every(p => p.bannerVersion === "prism-shrine-v6")).toBe(true);
      const home = await read(page, "home");
      const bag = await read(page, "inventory");
      expect(
        bag.items.entries.some(
          (stack) => stack.itemCode === "RAINBOW_GACHA_EGG",
        ),
      ).toBe(false);
      const seals = original.pulls.reduce((n, p) => n + p.shardsGranted, 0);
      expect(
        bag.items.entries.find((stack) => stack.itemCode === "MEMORY_SHARD")
          ?.quantity ?? 0,
      ).toBe(seals);
      const added = bag.equipment.entries.filter(
        (copy) => !before.equipment.entries.some((old) => old.id === copy.id),
      );
      expect(added.every((copy) => copy.level === 0)).toBe(true);
      expect(added.map((copy) => copy.itemCode).sort()).toEqual(
        original.pulls.flatMap((p) => (p.itemCode ? [p.itemCode] : [])).sort(),
      );
      for (const pull of original.pulls.filter((p) => p.species))
        expect(home.roster.pets.some((p) => p.species === pull.species)).toBe(
          true,
        );
      await page.keyboard.press("Escape");
      await button(page, "Bag").click();
      await page.locator('[data-tab="Equipment"]').click();
      for (const gear of added)
        await expect(page.locator('[data-id="' + gear.id + '"]')).toBeVisible();
      await page.locator('[data-tab="Items"]').click();
      await expect(page.locator('[data-id="RAINBOW_GACHA_EGG"]')).toHaveCount(
        0,
      );
      if (seals)
        await expect(page.locator('[data-id="MEMORY_SHARD"]')).toContainText(
          "×" + seals,
        );
      expect((await post(page, "auth/logout", {})).ok()).toBe(true);
      device = await browser.newContext({
        baseURL,
        viewport: { width, height: 844 },
      });
      const other = await device.newPage();
      expect((await post(other, "auth/login", credentials)).ok()).toBe(true);
      await other.goto("/home");
      await button(other, "Pets").click();
      await expect(
        other.locator('[data-pick="' + original.pulls[0].species + '"]'),
      ).toBeVisible();
      await button(
        other.getByRole("dialog", { name: "Pets" }),
        "Summon",
      ).click();
      await button(other, "History").click();
      await other.locator(".shrine-detail summary").click();
      await expect(other.locator(".shrine-detail li")).toHaveCount(count);
      for (const [index, name] of names.entries())
        await expect(
          other.locator(".shrine-detail li").nth(index),
        ).toContainText(name);
      const history = await read(other, "economy/summon/history");
      expect(history.batches.map((b) => b.id)).toEqual([original.id]);
      expect(history.batches[0].pulls).toEqual(original.pulls);
      expect((await read(other, "home")).economy.banner).toEqual(
        home.economy.banner,
      );
      expect(await read(other, "inventory")).toEqual(bag);
      await button(other, "Back to shrine").click();
      await device.clearCookies();
      await button(other, "History").click();
      await expect(button(other, "Play Now")).toBeVisible();
    } finally {
      await device?.close();
      if (userId) await db.query('DELETE FROM "User" WHERE id=$1', [userId]);
      await db.end();
    }
  });
}
