import { test, expect } from "@playwright/test";
import {
  createPractice,
  legalMoves,
  swapTiles,
} from "../../../packages/game-core/src/index.ts";
async function settle(page) {
  await expect(page.locator("#b-board")).toHaveAttribute("aria-busy", "false");
}
async function hint(page) {
  await page.locator("[data-hint]").click();
  return page
    .locator(".b-hinted")
    .evaluateAll((nodes) => nodes.map((n) => n.dataset.cell));
}
async function swapHint(page) {
  const [a, b] = await hint(page);
  await page.locator(`[data-cell="${a}"]`).click();
  await page.locator(`[data-cell="${b}"]`).click();
  await settle(page);
}
async function readyImages(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
  });
}

test("switch cooldown counts three matching turns and the practice toggle changes it without a reset", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/practice");
  await expect(page.locator("[data-switch-rule]")).toBeChecked();
  await page.locator('[data-actor="1"]').click();
  await settle(page);
  await expect(page.locator("[data-switch-status]")).toHaveText(
    "SWITCH IN 3 TURNS",
  );
  await page.locator('[data-skill="1"]').click();
  await settle(page);
  await expect(page.locator("[data-switch-status]")).toHaveText(
    "SWITCH IN 3 TURNS",
  );
  await page.locator('[data-cell="0"]').click();
  await page.locator('[data-cell="1"]').click();
  await expect(page.locator("#b-message")).toContainText("No match");
  await expect(page.locator("#b-turn")).toHaveText("1");
  for (const n of [2, 1, 0]) {
    await swapHint(page);
    if (n) {
      await expect(page.locator('[data-actor="0"]')).toBeDisabled();
      await expect(page.locator('[data-actor="2"]')).toBeDisabled();
    }
    await expect(page.locator("[data-switch-status]")).toHaveText(
      n ? `SWITCH IN ${n} TURN${n > 1 ? "S" : ""}` : "SWITCH PET",
    );
  }
  await page.locator('[data-actor="2"]').click();
  await settle(page);
  await expect(page.locator("[data-switch-status]")).toHaveText(
    "SWITCH IN 3 TURNS",
  );
  const board = await page.locator("#b-board").innerHTML(),
    hud = await page.locator("#b-player-hud").innerText();
  await page.locator("[data-switch-rule]").uncheck();
  expect(await page.locator("#b-board").innerHTML()).toBe(board);
  expect(await page.locator("#b-player-hud").innerText()).toBe(hud);
  await expect(page.locator("#b-turn")).toHaveText("4");
  for (const i of [0, 1]) {
    await page.locator(`[data-actor="${i}"]`).click();
    await settle(page);
  }
  await page.locator("[data-switch-rule]").check();
  await page.locator('[data-actor="0"]').click();
  await settle(page);
  await expect(page.locator("[data-switch-status]")).toHaveText(
    "SWITCH IN 3 TURNS",
  );
});

test("Rage earned from real matches enables the active pet's stronger Ultimate and consumes no mana", async ({
  page,
}, testInfo) => {
  await page.goto("/practice?seed=17011");
  await page.locator("[data-motion]").click();
  await expect(page.locator("[data-ultimate]")).toBeDisabled();
  let model = createPractice(17011);
  for (let n = 0; model.rage < 100 && n < 20; n++) {
    const choice = legalMoves(model.board)
      .map((move) => ({ move, result: swapTiles(model, ...move) }))
      .filter((c) => c.result.ok)
      .sort((a, b) => b.result.state.rage - a.result.state.rage)[0];
    await page.locator(`[data-cell="${choice.move[0]}"]`).click();
    await page.locator(`[data-cell="${choice.move[1]}"]`).click();
    await settle(page);
    model = choice.result.state;
  }
  expect(model.rage).toBe(100);
  await expect(page.locator("[data-rage]")).toHaveText("100/100");
  await expect(page.locator("[data-ultimate]")).toBeEnabled();
  await expect(page.locator("[data-ultimate]")).toContainText("Inferno Roar");
  const mana = await page.locator('[data-mana="0"]').innerText();
  await page.locator("[data-motion]").click();
  await page.locator('.b-pet-sprite[data-loaded="true"]').waitFor();
  await page.screenshot({
    path: testInfo.outputPath("ultimate-ready.png"),
    fullPage: true,
  });
  // Record short-lived VFX at creation; polling can miss a 650 ms aura on a busy runner.
  await page.evaluate(() => {
    window.ultimateEvidence = [];
    window.ultimateObserver = new MutationObserver((records) => {
      for (const record of records)
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches(".b-ultimate-aura"))
            window.ultimateEvidence.push("aura");
          if (node.matches(".b-combat-number"))
            window.ultimateEvidence.push(node.textContent);
        }
    });
    window.ultimateObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });
  });
  await page.locator("[data-ultimate]").click();
  await settle(page);
  const evidence = await page.evaluate(() => {
    window.ultimateObserver.disconnect();
    return window.ultimateEvidence;
  });
  expect(evidence).toContain("aura");
  expect(evidence).toContain("−468");
  await expect(page.locator("[data-rage]")).toHaveText("0/100");
  await expect(page.locator('[data-mana="0"]')).toHaveText(mana);
  await expect(page.locator("[data-ultimate]")).toBeDisabled();
  await expect(page.locator("#b-target-hud")).toContainText("∞ HP");
});

test("training copy, settings and accessibility labels are English", async ({
  page,
}) => {
  await page.goto("/practice");
  await expect(
    page.getByRole("heading", { name: "Training Grounds", exact: true }),
  ).toBeVisible();
  const inspect = async () =>
    page.evaluate(() =>
      [
        document.title,
        document.querySelector("#app").textContent,
        ...[...document.querySelectorAll("#app [aria-label],#app [title]")].map(
          (el) => el.getAttribute("aria-label") || el.getAttribute("title"),
        ),
      ].join(" "),
    );
  const vietnamese =
    /[\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u017f\u01a0-\u01b0\u1ea0-\u1ef9]/u;
  expect(await inspect()).not.toMatch(vietnamese);
  await page.locator("[data-settings]").click();
  await expect(
    page.getByRole("heading", { name: "Team & targets" }),
  ).toBeVisible();
  expect(await inspect()).not.toMatch(vietnamese);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.locator('[data-skill="0"]').click();
  await expect(page.locator("#b-message")).toContainText("Fire Breath");
  expect(await inspect()).not.toMatch(vietnamese);
  await settle(page);
});

test("battle layout has animated pet, infinite dummy, asset skill and no old dashboard", async ({
  page,
}, testInfo) => {
  const errors = [],
    missing = [],
    writes = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().includes("/art/") && r.status() >= 400) missing.push(r.url());
  });
  page.on("request", (r) => {
    if (r.method() !== "GET") writes.push(r.url());
  });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/practice");
  await expect(page.locator("[data-cell]")).toHaveCount(49);
  await expect(page.locator(".b-pet-sprite")).toHaveAttribute(
    "data-loaded",
    "true",
  );
  const pet = await page.locator("#b-pet-stage").boundingBox(),
    board = await page.locator("#b-board").boundingBox(),
    dummy = await page.locator("#b-dummy-stage").boundingBox();
  expect(pet.x + pet.width).toBeLessThan(board.x);
  expect(dummy.x).toBeGreaterThan(board.x + board.width);
  await expect(page.locator("#b-target-hud")).toContainText("∞ HP");
  await expect(page.locator("#b-target-hud")).toContainText("Never attacks");
  await expect(
    page.locator("#b-metrics,.b-guide,.b-log-panel,#b-heroes"),
  ).toHaveCount(0);
  await expect(page.locator("[data-actor]")).toHaveCount(3);
  await expect(page.locator("[data-skill]")).toHaveCount(1);
  await expect(page.locator("[data-ultimate]")).toHaveCount(1);
  expect((await page.locator("#b-skills").boundingBox()).height).toBeLessThan(
    88,
  );
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(
    await page
      .locator(".b-skill-icon")
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundImage),
  ).toContain("/art/skills/active-skills-v1.webp");
  const sprite = await page.locator(".b-pet-sprite").elementHandle();
  const first = await sprite.evaluate(
    (el) => getComputedStyle(el).backgroundPosition,
  );
  await expect
    .poll(
      () => sprite.evaluate((el) => getComputedStyle(el).backgroundPosition),
      { timeout: 5000 },
    )
    .not.toBe(first);
  await hint(page);
  expect(await sprite.evaluate((el) => el.isConnected)).toBe(true);
  await readyImages(page);
  await page.screenshot({
    path: testInfo.outputPath("board-desktop-v3.png"),
    fullPage: true,
  });
  expect(errors).toEqual([]);
  expect(missing).toEqual([]);
  expect(writes).toEqual([]);
});

test("pet switch recalls/deploys, updates skill and retains each pet's HP/mana", async ({
  page,
}) => {
  await page.goto("/practice");
  await page.locator("[data-switch-rule]").uncheck();
  await page.locator('[data-skill="0"]').click();
  await expect(page.locator('[data-actor="1"]')).toBeDisabled();
  for (const sel of [
    ".b-tile",
    ".b-dummy",
    ".b-switch-pet",
    "[data-reset]",
    "[data-skill]",
  ])
    await expect(page.locator(sel).first()).toHaveCSS("opacity", "1");
  await expect(page.locator(".b-combat-number")).toContainText("234");
  await settle(page);
  await expect(page.locator('[data-mana="0"]')).toContainText("10/100");
  await expect(page.locator("#b-target-hud")).toContainText("∞ HP");
  await page.locator('[data-actor="1"]').click();
  await expect(page.locator("#b-board")).toHaveAttribute("aria-busy", "true");
  await settle(page);
  await expect(page.locator('[data-actor="1"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#b-player-hud")).toContainText("Coralfin");
  await expect(page.locator("#b-skills")).toContainText("Healing Wave");
  await expect(page.locator('[data-mana="1"]')).toContainText("50/100");
  await page.locator('[data-skill="1"]').click();
  await settle(page);
  await expect(page.locator('[data-hp="1"]')).toContainText("696 / 800");
  await page.locator('[data-actor="2"]').click();
  await settle(page);
  await expect(page.locator("#b-skills")).toContainText("Leaf Ward");
  await page.locator('[data-skill="2"]').click();
  await settle(page);
  await expect(page.locator('[data-guard="2"]')).toContainText("144");
  await page.locator('[data-actor="0"]').click();
  await settle(page);
  await expect(page.locator('[data-mana="0"]')).toContainText("10/100");
  await expect(page.locator('[data-hp="0"]')).toContainText("870 / 1,000");
  await expect(page.locator('[data-skill="0"]')).toBeDisabled();
  await expect(page.locator("#b-turn")).toHaveText("1");
  await swapHint(page);
  await expect(page.locator("#b-turn")).toHaveText("2");
  await expect(page.locator("#b-target-hud")).toContainText("∞ HP");
});

test("multiple ranked dummies receive hit feedback only on the selected target", async ({
  page,
}) => {
  await page.goto("/practice");
  await page.locator("[data-settings]").click();
  await expect(page.locator("[name=retaliation]")).toHaveCount(0);
  await page.locator("[name=count]").selectOption("3");
  await page.locator("[name=tier]").selectOption("armored");
  await page.getByRole("button", { name: "Apply & train" }).click();
  await page.locator('[data-target="2"]').click();
  await expect(page.locator("#b-target-hud")).toContainText("Training Dummy 3");
  const dummyArt = page.locator('[data-target="2"] img');
  const resting = await dummyArt.boundingBox();
  await page.locator('[data-skill="0"]').click();
  // Sample the short recoil on an animation frame, before slower text assertions.
  await page.waitForFunction((x) => {
    const sprite = document.querySelector('[data-target="2"] img');
    return sprite.getBoundingClientRect().x > x + 1 &&
      sprite.getAnimations().length > 0 &&
      document.querySelector('[data-target="0"] img').getAnimations().length === 0;
  }, resting.x);
  await expect(page.locator(".b-combat-number")).toHaveText("−146");
  await expect(page.locator(".b-combat-number")).toHaveCSS(
    "color",
    "rgb(229, 57, 53)",
  );
  const number = await page.locator(".b-combat-number").boundingBox(),
    dummy = await page.locator('[data-target="2"]').boundingBox();
  expect(number.x + number.width / 2).toBeGreaterThan(dummy.x);
  expect(number.x + number.width / 2).toBeLessThan(dummy.x + dummy.width);
  expect(
    await page
      .locator('[data-target="0"] img')
      .evaluate((el) => el.getAnimations().length),
  ).toBe(0);
  await settle(page);
  expect((await dummyArt.boundingBox()).x).toBeCloseTo(resting.x, 1);
  await expect(page.locator("#b-target-hud")).toContainText("∞ HP");
  await expect(page.locator('[data-hp="0"]')).toContainText("750 / 1,000");
  await expect(page.locator(".b-combat-fx")).toHaveCount(0);
});

test("mobile swipe, switching, reduced motion and keyboard stay usable at 390 and 360", async ({
  browser,
}, testInfo) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto("/practice");
  await expect(page.locator("[data-cell]")).toHaveCount(49);
  await readyImages(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("board-mobile-v3.png"),
    fullPage: true,
  });
  expect(
    await page
      .locator(".b-pet-sprite")
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("none");
  const [a, b] = await hint(page),
    from = await page.locator(`[data-cell="${a}"]`).boundingBox(),
    to = await page.locator(`[data-cell="${b}"]`).boundingBox();
  await page.locator(`[data-cell="${a}"]`).dispatchEvent("pointerdown", {
    pointerId: 1,
    clientX: from.x + from.width / 2,
    clientY: from.y + from.height / 2,
  });
  await page.locator(`[data-cell="${b}"]`).dispatchEvent("pointerup", {
    pointerId: 1,
    clientX: to.x + to.width / 2,
    clientY: to.y + to.height / 2,
  });
  await settle(page);
  await expect(page.locator("#b-turn")).toHaveText("2");
  await page.locator('[data-actor="1"]').click();
  await settle(page);
  await expect(page.locator("#b-skills")).toContainText("Healing Wave");
  await expect(page.locator(".b-combat-fx")).toHaveCount(0);
  await page.setViewportSize({ width: 360, height: 780 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("board-mobile-360-v3.png"),
    fullPage: true,
  });
  await page.locator('[data-cell="0"]').focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('[data-cell="1"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-cell="1"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Escape");
  await expect(page.locator(".b-selected")).toHaveCount(0);
  await context.close();
});

test("motion can be disabled during a cast without lingering effects or frozen controls", async ({
  page,
}) => {
  await page.goto("/practice");
  await page.locator('[data-skill="0"]').click();
  await page.locator("[data-motion]").click();
  await settle(page);
  await expect(page.locator(".b-combat-fx")).toHaveCount(0);
  expect(
    await page
      .locator(".b-pet-sprite")
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("none");
  await page.locator('[data-actor="1"]').click();
  await settle(page);
  await expect(page.locator("#b-player-hud")).toContainText("Coralfin");
  await page.locator("[data-motion]").click();
  await expect(page.locator(".b-pet-sprite")).toHaveAttribute(
    "data-loaded",
    "true",
  );
});

test("formation validation and reset preserve single-pet setup; practice remains reachable from home", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?preview=home");
  await page.getByRole("button", { name: "Practice board" }).click();
  await expect(page).toHaveURL(/\/practice$/);
  await page.locator("[data-settings]").click();
  for (const pet of ["fire", "water", "nature"])
    await page.locator(`[name=pet][value=${pet}]`).uncheck();
  await page.getByRole("button", { name: "Apply & train" }).click();
  await expect(page.locator("#b-form-error")).toContainText(
    "Choose at least one pet",
  );
  await page.locator("[name=pet][value=water]").check();
  await page.locator("[name=hp]").selectOption("50");
  await page.locator("[name=mana]").selectOption("100");
  await page.getByRole("button", { name: "Apply & train" }).click();
  await expect(page.locator("[data-actor]")).toHaveCount(1);
  await page.locator('[data-skill="0"]').click();
  await settle(page);
  await expect(page.locator('[data-hp="0"]')).toContainText("496 / 800");
  await page.locator("[data-reset]").click();
  await expect(page.locator('[data-hp="0"]')).toContainText("400 / 800");
  await expect(page.locator('[data-mana="0"]')).toContainText("100/100");
});
