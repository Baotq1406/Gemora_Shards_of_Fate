import { test, expect } from "@playwright/test";

const pve = "/?preview=campaign&realm=nature&demo=woods&battle=1&seed=17011";
const liveFpsText = /^\d+ FPS$/;

async function openSettings(page) {
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  return page.getByRole("dialog", { name: "Settings", exact: true });
}

test("SFX preferences carry from the lobby into Practice and the PvE pause menu", async ({
  page,
}) => {
  await page.goto("/?preview=home");
  await page.evaluate(() => localStorage.setItem("gemora.shrine.sound", "off"));
  await page.reload();
  const lobby = await openSettings(page);
  const enabled = lobby.getByRole("checkbox", { name: "Sound effects" });
  await expect(enabled).not.toBeChecked();
  await enabled.check();
  const volume = lobby.getByRole("slider", { name: "SFX volume" });
  await volume.fill("35");
  await page.goto("/practice?seed=1&renderer=dom");
  const practice = await openSettings(page);
  await expect(
    practice.getByRole("slider", { name: "SFX volume" }),
  ).toHaveValue("35");
  await practice.getByRole("checkbox", { name: "Sound effects" }).uncheck();
  await page.goto(pve);
  await page.getByRole("button", { name: "Pause" }).click();
  const settings = await openSettings(page);
  await expect(
    settings.getByRole("checkbox", { name: "Sound effects" }),
  ).not.toBeChecked();
  await expect(
    settings.getByRole("slider", { name: "SFX volume" }),
  ).toHaveValue("35");
});

test("lobby FPS and the saved battle motion preference are available in settings", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("/?preview=home");
  await expect(page.locator("[data-settings-fps]")).toHaveCount(0);
  const lobby = await openSettings(page);
  await expect(lobby.locator("[data-settings-fps]")).toHaveText(/^\d+ FPS$/);
  const showFps = lobby.getByRole("checkbox", { name: "Show FPS" });
  await expect(showFps).not.toBeChecked();
  await showFps.check();
  await expect(page.locator(".b-live-fps")).toHaveCount(0);
  await lobby.getByRole("checkbox", { name: "Battle motion" }).uncheck();
  await expect(
    lobby.getByRole("checkbox", { name: /Lobby animations/ }),
  ).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-settings-fps]")).toHaveCount(0);

  await page.goto("/practice?seed=1&renderer=dom");
  const badge = page.locator(".b-live-fps");
  await expect(badge).toHaveText(liveFpsText);
  const badgeBounds = await badge.boundingBox();
  const hudBounds = await page.locator(".b-battle-hud").boundingBox();
  expect(badgeBounds.y + badgeBounds.height).toBeLessThan(hudBounds.y);
  const practice = await openSettings(page);
  await expect(
    practice.getByRole("checkbox", { name: "Show FPS" }),
  ).toBeChecked();
  const motion = practice.getByRole("checkbox", { name: /Battle motion/ });
  await expect(motion).not.toBeChecked();
  await expect(practice.locator("[data-settings-fps]")).toHaveText(
    "Motion is off",
  );
  await motion.check();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(motion).toBeDisabled();
  await expect(motion).not.toBeChecked();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(motion).toBeChecked();
  await practice.getByRole("button", { name: "Close", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Settings", exact: true }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Practice Setup" }).click();
  await expect(
    page.getByRole("heading", { name: "Practice Setup" }),
  ).toBeVisible();
});

for (const renderer of ["pixi", "dom"]) {
  test(`Practice shows live FPS and retains last board animation FPS with ${renderer}`, async ({
    page,
  }) => {
    if (renderer === "dom")
      await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      renderer === "pixi"
        ? "/practice?seed=1"
        : "/practice?seed=1&renderer=dom",
    );
    const board = page.locator("#b-board");
    const liveFps = page.locator(".b-live-fps");
    await expect(board).toHaveAttribute("data-renderer", renderer);
    await expect(liveFps).toBeHidden();
    const settings = await openSettings(page);
    const fps = settings.locator("[data-settings-fps]");
    await expect(fps).toHaveText("Play a move to measure");
    await settings.getByRole("checkbox", { name: "Show FPS" }).check();
    await settings.getByRole("button", { name: "Close", exact: true }).click();
    await expect(liveFps).toBeVisible();
    await expect(liveFps).toHaveText(liveFpsText);
    await expect(liveFps).toHaveCSS("pointer-events", "none");
    if (renderer === "pixi") {
      const badge = await liveFps.boundingBox();
      const team = await page
        .getByRole("button", { name: "Practice Setup" })
        .boundingBox();
      expect(badge.x + badge.width).toBeLessThan(team.x);
      expect(badge.y).toBeGreaterThanOrEqual(team.y);
      expect(badge.y + badge.height).toBeLessThanOrEqual(team.y + team.height);
    }
    await page.locator('[data-cell="31"]').click();
    await page.locator('[data-cell="32"]').click();
    await page
      .locator(".b-gem-tally > span")
      .first()
      .waitFor({ state: "attached" });
    await liveFps.evaluate((badge) => {
      badge.textContent = "Waiting for the next sample";
    });
    await expect(liveFps).toHaveText(liveFpsText);
    await expect(board).toHaveAttribute("aria-busy", "true");
    await expect(board).toHaveAttribute("aria-busy", "false", {
      timeout: 15000,
    });
    await expect(page.locator("[data-settings-fps]:visible")).toHaveCount(0);
    await openSettings(page);
    await expect(fps).toHaveText(
      renderer === "pixi" ? /^\d+ FPS$/ : /^≈ \d+ FPS$/,
    );
    await expect(settings.locator("[data-settings-fps-label]")).toHaveText(
      renderer === "pixi"
        ? "Last board animation"
        : "Last board animation (estimated)",
    );
    await settings.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByRole("button", { name: "Reset session" }).click();
    await openSettings(page);
    await expect(fps).toHaveText("Play a move to measure");
    await settings.getByRole("button", { name: "Close", exact: true }).click();
    await page.locator("[data-skill]").click();
    await expect(board).toHaveAttribute("aria-busy", "true");
    await expect(liveFps).toBeVisible();
    await expect(liveFps).toHaveText(liveFpsText);
    await expect(board).toHaveAttribute("aria-busy", "false");
    await openSettings(page);
    await settings.getByRole("checkbox", { name: "Battle motion" }).uncheck();
    await settings.getByRole("button", { name: "Close", exact: true }).click();
    await page.reload();
    await expect(liveFps).toHaveText(liveFpsText);
    await openSettings(page);
    await settings.getByRole("checkbox", { name: "Show FPS" }).uncheck();
    await settings.getByRole("button", { name: "Close", exact: true }).click();
    await page.reload();
    await expect(liveFps).toBeHidden();
  });
}

test("the mobile PvE FPS badge starts a fresh sample after Resume", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${pve}&renderer=dom`);
  const badge = page.locator(".b-live-fps");
  const pause = page.getByRole("button", { name: "Pause battle" });
  const clock = page.getByRole("timer", { name: "Turn time remaining" });
  await pause.click();
  const settings = await openSettings(page);
  await settings.getByRole("checkbox", { name: "Show FPS" }).check();
  await expect(badge).toBeHidden();
  await settings.getByRole("button", { name: "Back", exact: true }).click();
  const resume = page.getByRole("button", { name: "Resume" });
  await resume.click();
  await expect(badge).toHaveText(liveFpsText);
  const fpsBounds = await badge.boundingBox();
  const pauseBounds = await pause.boundingBox();
  const clockBounds = await clock.boundingBox();
  expect(fpsBounds.y).toBeGreaterThanOrEqual(
    pauseBounds.y + pauseBounds.height,
  );
  expect(fpsBounds.y + fpsBounds.height).toBeLessThanOrEqual(clockBounds.y);
  await pause.click();
  await expect(badge).toBeHidden();
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 200));
  await resume.click();
  await expect(badge).toHaveText("– FPS");
  await page.clock.runFor(450);
  await expect(badge).toHaveText("– FPS");
  await page.clock.runFor(100);
  await expect(badge).toHaveText(liveFpsText);

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(badge).toBeHidden();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(badge).toBeHidden();
  await expect(resume).toBeVisible();
});

test("PvE pause settings retain the last board FPS and keep battle motion across reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${pve}&renderer=dom`);
  const board = page.locator("#b-board");
  await expect(board).toHaveAttribute("aria-busy", "false", { timeout: 15000 });
  await page.locator("[data-hint]").click();
  const [a, b] = await page
    .locator(".b-hinted")
    .evaluateAll((cells) => cells.map((cell) => cell.dataset.cell));
  await board.locator(`[data-cell="${a}"]`).click();
  await board.locator(`[data-cell="${b}"]`).click();
  await expect(board).toHaveAttribute("aria-busy", "false", { timeout: 20000 });
  await page.getByRole("button", { name: "Pause battle" }).click();
  const settings = await openSettings(page);
  await expect(settings.locator("[data-settings-fps]")).toHaveText(
    /^≈ \d+ FPS$/,
  );
  await settings.getByRole("checkbox", { name: "Battle motion" }).uncheck();
  await expect(settings.locator("[data-settings-fps]")).toHaveText(
    "Motion is off",
  );
  await page.reload();
  await page.getByRole("button", { name: "Pause battle" }).click();
  await openSettings(page);
  await expect(
    settings.getByRole("checkbox", { name: "Battle motion" }),
  ).not.toBeChecked();
});
