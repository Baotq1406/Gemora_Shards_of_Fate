import { test, expect } from "@playwright/test";
import { eggItemCode } from "@gemora/game-core/economy";

async function lobby(page, day = 1, demoCheckIn = false) {
  await page.goto("/?preview=create-player");
  await expect(page.locator("[data-change-avatar]")).toBeVisible();
  const economy = {
    balances: { GOLD: 1450 },
    inventory: [
      { itemCode: eggItemCode, quantity: 120, item: { name: "Eggs" } },
    ],
    checkIn: {
      gameDate: "2026-12-01",
      serverTime: "2026-12-01T12:00:00Z",
      nextResetAt: "2026-12-01T17:00:00Z",
      claimedDays: day - 1,
      canClaim: true,
      rewards: Array.from({ length: 7 }, (_, i) => ({
        eggs: i === 6 ? 30 : 10,
        gold: i === 6 ? 300 : 100,
      })),
    },
  };
  await page.route(
    "**/api/v1/players/me/economy/check-in/claim",
    async (route) => {
      economy.balances.GOLD += day === 7 ? 300 : 100;
      economy.inventory[0].quantity += day === 7 ? 30 : 10;
      economy.checkIn.claimedDays = day;
      economy.checkIn.canClaim = false;
      await route.fulfill({ json: economy });
    },
  );
  await page.route("**/api/v1/players/me/economy/mail/status", (route) =>
    route.fulfill({ json: { hasUpdates: false } }),
  );
  await page.evaluate(
    async ({ economy, demoCheckIn }) => {
      const { startPlayerScreen } = await import("/src/app/player-screen.ts");
      startPlayerScreen("home", {
        economy,
        demoCheckIn,
        roster: { pets: [], openingCleared: 0 },
        player: { playerName: "Wallet", avatarKey: "crystal-dragon" },
        updateHome() {},
        create: async () => {},
        avatar: async () => {},
        account() {},
        signOut: async () => {},
      });
    },
    { economy, demoCheckIn },
  );
}

for (const [width, day] of [
  [390, 1],
  [390, 7],
  [1440, 1],
  [1440, 7],
]) {
  test(`check-in flights reach wallet at ${width}px, day ${day}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await lobby(page, day);
    await expect(page.locator('[data-wallet="eggs"] strong')).toHaveText("120");
    await page.getByRole("button", { name: "Events", exact: true }).click();
    const overlay = page.locator(".g-dialog-backdrop");
    await expect(overlay.locator(".check-in-intro")).toContainText(
      "triple rewards",
    );
    await page.getByRole("dialog").evaluate(async (node) => {
      await document.fonts.ready;
      await Promise.all(
        node.getAnimations().map((animation) => animation.finished),
      );
    });
    const progress = overlay.getByRole("progressbar", {
      name: "Days collected",
    });
    await expect(progress).toHaveAttribute("aria-valuenow", String(day - 1));
    await expect(overlay.locator(".check-in-track i")).toHaveCount(7);
    await expect(overlay.getByRole("timer")).toHaveText(/\d{2}:\d{2}:\d{2}/);
    const first = await overlay.locator('[data-day="1"]').boundingBox();
    const fourth = await overlay.locator('[data-day="4"]').boundingBox();
    const third = await overlay.locator('[data-day="3"]').boundingBox();
    const grand = await overlay.locator('[data-day="7"]').boundingBox();
    expect(fourth.x).toBe(first.x);
    expect(fourth.y).toBeGreaterThan(first.y);
    expect(grand.x).toBeGreaterThan(third.x);
    expect(grand.y).toBe(first.y);
    await page.screenshot({ path: info.outputPath("available.png") });
    const hud = await overlay.locator(".home-wallet").boundingBox();
    const dialog = await page.getByRole("dialog").boundingBox();
    expect(hud.y + hud.height).toBeLessThan(dialog.y);
    const card = overlay.locator(`[data-day="${day}"]`);
    const before = await card.boundingBox();
    await expect(overlay.locator(".claimed-ribbon")).toHaveCount(day - 1);
    await expect(overlay.locator(".claimed-ribbon-enter")).toHaveCount(0);
    await page
      .getByRole("button", { name: `Claim Day ${day}`, exact: true })
      .click();
    await expect(page.locator(".home-reward-flight")).toHaveCount(7);
    const ribbon = card.locator(".claimed-ribbon-enter");
    await expect(overlay.locator(".claimed-ribbon-enter")).toHaveCount(1);
    await expect(ribbon).toHaveCSS("animation-name", "claimed-ribbon-press");
    await expect(ribbon).toHaveText("Claimed");
    await page.waitForTimeout(300);
    await page.screenshot({ path: info.outputPath("burst.png") });
    await expect(overlay.locator('[data-wallet="eggs"] strong')).toHaveText(
      day === 7 ? "150" : "130",
    );
    await expect(overlay.locator('[data-wallet="gold"] strong')).toHaveText(
      day === 7 ? "1,750" : "1,550",
    );
    await expect(page.locator(".home-reward-flight")).toHaveCount(0);
    await expect(progress).toHaveAttribute("aria-valuenow", String(day));
    await expect(overlay.locator(".check-in-clock")).toContainText(
      day === 7 ? "New cycle in" : "Next reward in",
    );
    const after = await card.boundingBox();
    expect(after.x).toBe(before.x);
    expect(after.y).toBe(before.y);
    expect(after.width).toBe(before.width);
    expect(after.height).toBe(before.height);
    const bounds = await card
      .locator(".check-in-action .claimed-ribbon")
      .boundingBox();
    const rewards = await card.locator(".check-in-amounts").boundingBox();
    expect(bounds.y).toBeGreaterThanOrEqual(rewards.y + rewards.height);
    expect(bounds.x).toBeGreaterThan(after.x);
    expect(bounds.x + bounds.width).toBeLessThan(after.x + after.width);
    expect(bounds.y + bounds.height).toBeLessThan(after.y + after.height);
    await page.screenshot({ path: info.outputPath("claimed.png") });
    await page.keyboard.press("Escape");
    await expect(page.locator('[data-wallet="eggs"] strong')).toHaveText(
      day === 7 ? "150" : "130",
    );
    await page.getByRole("button", { name: "Events", exact: true }).click();
    await expect(page.locator(".home-reward-flight")).toHaveCount(0);
    await expect(page.locator(".claimed-ribbon")).toHaveCount(day);
    await expect(page.locator(".claimed-ribbon-enter")).toHaveCount(0);
  });
}

test("closing during collection settles balances and removes particles", async ({
  page,
}) => {
  await lobby(page);
  await page.getByRole("button", { name: "Events", exact: true }).click();
  await page.getByRole("button", { name: "Claim Day 1", exact: true }).click();
  await expect(page.locator(".home-reward-flight")).toHaveCount(7);
  await page.keyboard.press("Escape");
  await expect(page.locator(".home-reward-flight")).toHaveCount(0);
  await expect(page.locator(".claimed-ribbon-enter")).toHaveCount(0);
  await expect(page.locator('[data-wallet="gold"] strong')).toHaveText("1,550");
});

for (const setting of ["system", "game"]) {
  test(`${setting} motion setting settles immediately without effects`, async ({
    page,
  }) => {
    if (setting === "system")
      await page.emulateMedia({ reducedMotion: "reduce" });
    await lobby(page);
    if (setting === "game") {
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      await page.locator("[data-home-motion]").uncheck();
      await page.keyboard.press("Escape");
    }
    await page.getByRole("button", { name: "Events", exact: true }).click();
    await page
      .getByRole("button", { name: "Claim Day 1", exact: true })
      .click();
    await expect(
      page.locator('.g-dialog-backdrop [data-wallet="gold"] strong'),
    ).toHaveText("1,550");
    await expect(page.locator(".home-reward-flight")).toHaveCount(0);
    await expect(page.locator(".claimed-ribbon")).toBeVisible();
    await expect(page.locator(".claimed-ribbon-enter")).toHaveCount(0);
  });
}

test("failed claims keep balances and allow retry", async ({ page }) => {
  await lobby(page);
  await page.route("**/api/v1/players/me/economy/check-in/claim", (route) =>
    route.fulfill({ status: 503, json: { message: "Try again shortly." } }),
  );
  await page.getByRole("button", { name: "Events", exact: true }).click();
  const button = page.getByRole("button", { name: "Claim Day 1", exact: true });
  await button.click();
  await expect(page.locator(".check-in output")).not.toBeEmpty();
  await expect(button).toBeEnabled();
  await expect(
    page.locator(".g-dialog-backdrop [data-wallet=gold] strong"),
  ).toHaveText("1,450");
  await expect(page.locator(".home-reward-flight")).toHaveCount(0);
  await expect(page.locator(".check-in-day.done")).toHaveCount(0);
});

test("demo reset replays locally and restores the server wallet on close", async ({
  page,
}) => {
  await lobby(page, 1, true);
  let claims = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/check-in/claim")) claims++;
  });
  await page.getByRole("button", { name: "Events", exact: true }).click();
  await page.getByRole("button", { name: "Claim Day 1", exact: true }).click();
  await expect(page.locator(".home-reward-flight")).toHaveCount(7);
  const reset = page.getByRole("button", { name: "Reset demo", exact: true });
  await expect(reset).toBeDisabled();
  await expect(reset).toBeEnabled();
  for (let i = 0; i < 2; i++) {
    await reset.click();
    await expect(page.locator(".check-in-day.done")).toHaveCount(0);
    await page
      .getByRole("button", { name: "Claim Day 1", exact: true })
      .click();
    await expect(page.locator(".home-reward-flight")).toHaveCount(7);
    await expect(
      page.locator(".g-dialog-backdrop [data-wallet=gold] strong"),
    ).toHaveText("1,650");
    await expect(reset).toBeEnabled();
  }
  expect(claims).toBe(1);
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-wallet=gold] strong")).toHaveText("1,550");
  await page.getByRole("button", { name: "Events", exact: true }).click();
  await expect(page.locator(".check-in-day.done")).toHaveCount(1);
});

test("regular accounts do not show the demo reset", async ({ page }) => {
  await lobby(page);
  await page.getByRole("button", { name: "Events", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Reset demo", exact: true }),
  ).toHaveCount(0);
});

test("the countdown stays on server time across reopening and device clock changes", async ({
  page,
}) => {
  await page.clock.install();
  await lobby(page);
  const events = page.getByRole("button", { name: "Events", exact: true });
  await events.click();
  const clock = page.getByRole("timer");
  const seconds = async () =>
    (await clock.innerText())
      .split(":")
      .reduce((sum, n) => sum * 60 + Number(n), 0);
  const start = await seconds();
  expect(start).toBeGreaterThan(17990);
  await page.clock.fastForward(5000);
  expect(await seconds()).toBeLessThanOrEqual(start - 4);
  await page.keyboard.press("Escape");
  await page.clock.fastForward(10000);
  await page.clock.setFixedTime(new Date("2031-05-01T12:00:00Z"));
  await events.click();
  expect(await seconds()).toBeLessThanOrEqual(start - 14);
  expect(await seconds()).toBeGreaterThan(start - 25);
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
});

test("the full calendar is reachable on narrow and landscape phones", async ({
  page,
}) => {
  await lobby(page, 7);
  await page.getByRole("button", { name: "Events", exact: true }).click();
  for (const [width, height] of [
    [320, 568],
    [740, 360],
  ]) {
    await page.setViewportSize({ width, height });
    const detail = page.locator(".home-event-detail");
    expect(
      await detail.evaluate((node) => node.scrollWidth <= node.clientWidth),
    ).toBe(true);
    const progress = page.getByRole("progressbar");
    await progress.scrollIntoViewIfNeeded();
    await expect(progress).toBeInViewport();
    await page
      .getByRole("button", { name: "Claim Day 7" })
      .scrollIntoViewIfNeeded();
    await expect(page.getByRole("button", { name: "Close" })).toBeInViewport();
  }
});
