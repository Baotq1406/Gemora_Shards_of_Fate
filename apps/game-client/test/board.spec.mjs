import { test, expect } from "@playwright/test";

// Keep combat fixtures reproducible. Random session entry is covered separately.
test.beforeEach(async ({ page }) => {
  await page.addInitScript((seeds) => {
    const params = new URLSearchParams(location.search);
    const seed = params.get("demo") === "woods"
      ? seeds[Number(params.get("battle")) - 1] ?? 17011
      : 17011;
    const randomValues = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (values) => {
      crypto.getRandomValues = randomValues;
      values.fill(seed);
      return values;
    };
  }, OPENING.map(encounter => encounter.seed));
});
import {
  WOODS_BALANCE_RULES,
  createPractice,
  createLesson,
  expireTurn,
  legalMoves,
  swapTiles,
  switchHero,
  useSkill,
  DEFAULT_PRACTICE,
} from "../../../packages/game-core/src/index.ts";
import { OPENING, createOpeningBattle } from "../../../packages/game-core/src/campaign/opening.ts";
async function settle(page) {
  await expect(page.locator("#b-board")).toHaveAttribute("aria-busy", "false");
}
async function toggleBattleMotion(page) {
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("checkbox", { name: "Battle motion" }).click();
  await settings.getByRole("button", { name: "Close", exact: true }).click();
}
async function hint(page) {
  await page.locator("[data-hint]").click();
  return page
    .locator(".b-hinted")
    .evaluateAll((nodes) => nodes.map((n) => n.dataset.cell));
}
async function swapHint(page, timeout) {
  const [a, b] = await hint(page);
  await page.locator(`[data-cell="${a}"]`).click();
  await page.locator(`[data-cell="${b}"]`).click();
  await expect(page.locator("#b-board")).toHaveAttribute("aria-busy", "false", { timeout });
}
async function readyImages(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
  });
}

test("Practice casts a V2.1 skill with Shrine art and two Fire pets in the team", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/practice?seed=17011");
  await page.locator("[data-settings]").click();
  await page.locator('[data-setup-slot="1"]').click();
  await page.locator('[data-setup-pet="ashclaw"]').click();
  await page.locator('[data-setup-slot="2"]').click();
  await page.getByRole("button", { name: "Remove pet" }).click();
  await page.locator(".b-setup-advanced summary").click();
  await page.locator('[name="mana"]').selectOption("100");
  await page.getByRole("button", { name: "Start new session" }).click();

  await expect(page.locator("[data-actor]")).toHaveCount(2);
  await page.locator(".b-switch-wheel").press("Enter");
  await page.locator('[data-actor="1"]').click();
  await settle(page);
  await expect(page.locator(".b-pet-art")).toHaveAttribute("src", /shrine\/ashclaw\.webp$/);
  await page.getByRole("button", { name: /Cinder Roar/ }).click();
  await settle(page);
  await expect(page.locator("[data-combat-status]")).toContainText("Infernal Armor · 3");
  expect(errors).toEqual([]);
});

for (const width of [1280, 390]) {
  test(`Gem's regular ward retains 50 shield and one +35% attack through switching and turns at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("/practice?seed=17011");
    await page.locator("[data-switch-rule]").uncheck();
    await page.locator("[data-settings]").click();
    await page.locator('[data-setup-slot="0"]').click();
    await page.locator('[data-setup-pet="gem"]').click();
    await page.locator('[data-setup-slot="1"]').click();
    await page.getByRole("button", { name: "Remove pet" }).click();
    await page.locator(".b-setup-advanced summary").click();
    await page.locator('[name="mana"]').selectOption("100");
    await page.locator('[name="drill"]').selectOption("prism");
    await page.getByRole("button", { name: "Start new session" }).click();

    const skill = page.locator("[data-skill]");
    await expect(skill).toContainText("Crystal Guard");
    await expect(skill).toContainText("50 shield / +35% hit");
    await expect(skill).toHaveAttribute("title", /Both persist through turns and switching/);
    await expect(page.locator("[data-ultimate]")).toContainText("320% ATK");
    await skill.click();
    await settle(page);
    await expect(page.locator('[data-guard="0"]')).toContainText("50");
    await expect(page.locator('[data-mana="0"]')).toContainText("60/100");
    await expect(page.locator("[data-next-attack]")).toHaveText("Next attack +35%");

    const switchTo = async actor => {
      const wheel = page.locator(".b-switch-wheel");
      if (await wheel.isVisible()) await wheel.press("Enter");
      await page.locator(`[data-actor="${actor}"]`).click();
      await settle(page);
    };
    await switchTo(1);
    await switchTo(0);
    await expect(page.locator('[data-guard="0"]')).toContainText("50");
    await expect(page.locator("[data-next-attack]")).toHaveText("Next attack +35%");

    const lesson = createLesson("prism");
    let model = createPractice(17011, { ...DEFAULT_PRACTICE, pets: ["normal", "nature"], mana: 100, switchCooldown: false });
    Object.assign(model, { board: lesson.state.board, seed: lesson.state.seed, nextId: lesson.state.nextId });
    model = useSkill(model, 0).state;
    await page.locator(`[data-cell="${lesson.move[0]}"]`).click();
    await page.locator(`[data-cell="${lesson.move[1]}"]`).click();
    await settle(page);
    model = swapTiles(model, ...lesson.move).state;
    await expect(page.locator("#b-turn")).toHaveText("2");
    await expect(page.locator('[data-guard="0"]')).toContainText("50");
    await expect(page.locator("[data-next-attack]")).toHaveText("Next attack +35%");
    await skill.click();
    await settle(page);
    model = useSkill(model, 0).state;
    await expect(page.locator('[data-guard="0"]')).toContainText("50");
    await expect(page.locator("[data-next-attack]")).toHaveText("Next attack +35%");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`gem-ward-${width}.png`) });

    const sword = legalMoves(model.board).find(move =>
      swapTiles(model, ...move).frames.some(frame => frame.effects.some(effect => effect.kind === "attack")),
    );
    expect(sword).toBeTruthy();
    await page.locator(`[data-cell="${sword[0]}"]`).click();
    await page.locator(`[data-cell="${sword[1]}"]`).click();
    await settle(page);
    await expect(page.locator("[data-next-attack]")).toHaveCount(0);
    await expect(page.locator('[data-guard="0"]')).toContainText("50");
    expect(errors).toEqual([]);
  });
}

test("Pixi and DOM resolve the same cascade and context loss preserves the practice session", async ({ page }) => {
  const tiles = () => page.locator("[data-cell]").evaluateAll(cells =>
    cells.map(cell => [cell.dataset.tile, cell.dataset.kind, cell.dataset.special]));
  await page.goto("/practice?seed=1&renderer=dom");
  await page.locator('[data-cell="2"]').click();
  await page.locator('[data-cell="3"]').click();
  await settle(page);
  const expected = await tiles();
  await page.goto("/practice?seed=1");
  await expect(page.locator("#b-board")).toHaveAttribute("data-renderer", "pixi", { timeout: 15000 });
  await expect(page.locator(".b-pixi-board")).toBeVisible();
  await expect(page.locator(".b-gem img")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('[data-cell="2"]').click();
  await page.locator('[data-cell="3"]').click();
  await settle(page);
  expect(await tiles()).toEqual(expected);
  await page.locator(".b-pixi-board").evaluate(canvas => {
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    gl.getExtension("WEBGL_lose_context").loseContext();
  });
  await expect(page.locator("#b-board")).toHaveAttribute("data-renderer", "dom");
  await expect(page.locator(".b-gem img").first()).toBeVisible();
  expect(await tiles()).toEqual(expected);
  await swapHint(page);
  await expect(page.locator("#b-turn")).toHaveText("3");
});

async function startDrill(page, drill, renderer = "pixi") {
  await page.goto("/practice?renderer=" + renderer);
  await page.locator("[data-settings]").click();
  await page.locator('[name="drill"]').selectOption(drill);
  await page.getByRole("button", { name: "Start new session" }).click();
}

test("Practice Setup keeps a mobile draft isolated and applies team, dummy settings and drill only on start", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?preview=board&renderer=dom&seed=17011");
  await swapHint(page);
  await page.locator(".b-switch-wheel").press("Enter");
  await page.locator('[data-actor="1"]').click();
  await settle(page);
  const snapshot = () => page.locator("#b-board [data-cell]").evaluateAll(cells =>
    cells.map(cell => [cell.dataset.kind, cell.dataset.special]),
  );
  const board = await snapshot();
  const turn = await page.locator("#b-turn").textContent();
  const state = await page.locator("#b-player-hud summary").textContent();
  const switchStatus = await page.locator("[data-switch-status]").textContent();
  const trigger = page.getByRole("button", { name: "Practice Setup", exact: true });
  await trigger.click();
  const setup = page.getByRole("dialog", { name: "Practice Setup" });
  await expect(setup.locator("[data-switch-rule]")).toHaveCount(0);
  const dummy = setup.getByRole("group", { name: "Training Dummy" });
  await expect(dummy).toBeVisible();
  await expect(dummy.getByRole("radio")).toHaveCount(0);
  await expect(setup.getByText("Count", { exact: true })).toHaveCount(0);
  await expect(setup.getByText("Sparring", { exact: true })).toHaveCount(0);
  await setup.locator('[data-setup-slot="1"]').click();
  await expect(setup.locator('[data-setup-pet="emberhorn"]')).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(setup.locator('[data-setup-slot="1"]')).toBeFocused();
  await setup.locator('[data-setup-slot="1"]').click();
  await setup.locator('[data-setup-pet="auralis"]').click();
  await dummy.getByLabel("Element").selectOption("fire");
  await setup.locator(".b-setup-advanced summary").click();
  await expect(setup.getByLabel("Starting HP")).toBeVisible();
  await setup.getByLabel("Starting mana").selectOption("100");
  await expect(setup.locator("[data-setup-summary]")).toContainText("100 mana");
  const footer = await setup.getByRole("button", { name: "Start new session" }).boundingBox();
  expect(footer.y + footer.height).toBeLessThanOrEqual(640);
  expect(await setup.evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth)).toBe(true);
  await setup.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(trigger).toBeFocused();
  await expect(page.locator("#b-turn")).toHaveText(turn);
  expect(await page.locator("#b-player-hud summary").textContent()).toBe(state);
  await expect(page.locator("[data-switch-status]")).toHaveText(switchStatus);
  expect(await snapshot()).toEqual(board);

  await trigger.click();
  await expect(setup.locator('[data-setup-slot="1"]')).toContainText("Coralfin");
  await expect(dummy.getByLabel("Element")).toHaveValue("normal");
  await dummy.getByLabel("Element").selectOption("water");
  await dummy.getByLabel("Rank").selectOption("armored");
  await setup.getByLabel("Practice board").selectOption("prism");
  await setup.getByRole("button", { name: "Start new session" }).click();
  await expect(page.locator("#b-turn")).toHaveText("1");
  await expect(page.locator("[data-target]")).toHaveCount(1);
  await expect(page.locator("#b-target-hud")).toContainText("Never attacks");
  await expect(page.locator("#b-target-hud")).toContainText("DEF 60");
  await expect(page.locator("#b-target-hud")).toContainText("water");
  await expect(page.locator("[data-switch-rule]")).toBeChecked();
  await expect(page.locator(".b-hinted")).toHaveCount(2);
});

for (const renderer of ["dom", "pixi"]) {
  for (const drill of ["row", "column", "burst", "prism"]) {
    test(renderer + " activates the " + drill + " direct match before turn handoff", async ({ page }) => {
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      if (renderer === "pixi") await page.setViewportSize({ width: 390, height: 844 });
      await startDrill(page, drill, renderer);
      await expect(page.locator("#b-board")).toHaveAttribute("data-renderer", renderer);
      await expect(page.locator('[data-special="none"]')).toHaveCount(49);
      const {state, move} = createLesson(drill);
      const expected = swapTiles(state, ...move);
      await page.locator('[data-cell="' + move[0] + '"]').click();
      await page.locator('[data-cell="' + move[1] + '"]').click();
      const createsDouble = drill === "row" || drill === "column";
      const double = page.locator('[data-special="double"]');
      if (createsDouble) {
        await expect(double).toHaveCount(1);
        await expect(double).toHaveAccessibleName(/Double value \(×2\)/);
      } else {
        await expect(page.locator('[data-match-special="' + drill + '"]')).toHaveAccessibleName(
          drill === "prism" ? "Fate Prism" : "Burst 3x3"
        );
        if (drill === "prism") {
          await expect(page.locator("#b-board .b-match-effect")).toHaveCount(0);
        }
      }
      await settle(page);
      await expect(page.locator("#b-turn")).toHaveText("2");
      await expect(double).toHaveCount(createsDouble ? 1 : 0);
      expect(await page.locator("[data-cell]").evaluateAll(cells => cells.map(cell => Number(cell.dataset.tile))))
        .toEqual(expected.state.board.map(tile => tile.id));
      expect(errors).toEqual([]);
      await page.locator("[data-reset]").click();
      await expect(page.locator('[data-special="none"]')).toHaveCount(49);
      await expect(page.locator("#b-turn")).toHaveText("1");
    });
  }
}

test("Prism sends mana from the whole board after cascades and preserves skill buttons", async ({ page }) => {
  await startDrill(page, "prism");
  await expect(page.locator("#b-board")).toHaveAttribute("data-renderer", "pixi");
  await page.evaluate(() => { window.practiceSkill = document.querySelector("[data-skill]"); });
  await page.locator('[data-cell="31"]').click();
  await page.locator('[data-cell="24"]').click();
  await page.waitForSelector(".b-mana-flight", { state: "attached" });
  await expect(page.locator(".b-reward-chip.current")).toHaveAttribute("aria-label", "Storm Crystal ×14");
  await toggleBattleMotion(page);
  await settle(page);
  await expect(page.locator(".b-mana-flight,.b-board-still")).toHaveCount(0);
  await expect(page.locator('[data-mana="0"]')).toContainText("100/100");
  expect(await page.evaluate(() => window.practiceSkill === document.querySelector("[data-skill]"))).toBe(true);
});

test("touch and keyboard complete a direct Prism match in one swap and show the current rules", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  await startDrill(page, "prism");
  await page.locator('[data-cell="31"]').tap();
  await page.locator('[data-cell="24"]').tap();
  await settle(page);
  await expect(page.locator("#b-turn")).toHaveText("2");
  await expect(page.locator('[data-kind="prism"]')).toHaveCount(0);
  await expect(page.locator('[data-mana="0"]')).toContainText("100/100");
  await page.locator("[data-reset]").click();
  await page.locator('[data-cell="31"]').focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await settle(page);
  await expect(page.locator("#b-turn")).toHaveText("2");
  const guideButton = page.getByRole("button", { name: "Match rules" });
  await guideButton.click();
  const guide = page.getByRole("dialog", { name: "Match rules" });
  await expect(guide).toBeVisible();
  await expect(guide).toContainText("all sigils of the matched kind");
  await guide.getByRole("button", { name: "Close" }).click();
  await expect(guideButton).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await context.close();
});

test("collects all waves before showing each reward and accepts Motion Off during payout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/practice?seed=1");
  const mana = page.locator('[data-mana="0"]');
  await page.locator('[data-cell="2"]').click();
  await page.locator('[data-cell="3"]').click();
  await expect(page.locator(".b-gem-tally")).toContainText("×3");
  await expect(mana).toContainText("50/100");
  const current = page.locator(".b-reward-chip.current");
  await expect(current).toHaveAttribute("aria-label", "Dragon Sword ×6");
  await expect(mana).toContainText("50/100");
  await expect(current).toHaveAttribute("aria-label", "Storm Crystal ×6");
  await toggleBattleMotion(page);
  await settle(page);
  await expect(mana).toContainText("86/100");
  await expect(page.locator(".b-reward-tray")).toBeHidden();
  await expect(page.locator("#b-turn")).toHaveText("2");
});

test("the lightweight board preserves cells after an illegal swap and a cascade", async ({page}) => {
  await page.goto("/practice?renderer=dom");
  const first = page.locator('[data-cell="0"]');
  const id = await first.getAttribute("data-tile");
  await first.click();
  await page.locator('[data-cell="1"]').click();
  await settle(page);
  await expect(first).toHaveAttribute("data-tile", id);
  await expect(page.locator("#b-turn")).toHaveText("1");
  await swapHint(page);
  await expect(page.locator("#b-board canvas")).toHaveCount(0);
  await expect(page.locator(".b-gem:not([hidden])")).toHaveCount(49);
});

test("woods battle animates with Pixi and completes an enemy turn", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/?preview=campaign&realm=nature&demo=woods");
  await page.locator('[data-stage="9"]').click();
  await page.getByRole("link", { name: "Play demo" }).click();
  await expect(page.locator("#b-target-hud")).toContainText("Elderbloom");
  await expect(page.locator("#b-board")).toHaveAttribute("data-renderer", "pixi", { timeout: 15000 });
  // Both the player and the opponent can resolve multiple animated waves.
  await swapHint(page, 15000);
  await expect(page.locator("#b-turn")).toHaveText("2");
});

test("Acorncap's opening attack frame matches its idle size on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?preview=campaign&realm=nature&demo=woods");
  await page.locator('[data-stage="6"]').click();
  await page.getByRole("link", { name: "Play demo" }).click();
  const sizes = await page
    .locator(".b-enemy-visual")
    .evaluate(async (visual) => {
      const { playClip, clearClip } =
        await import("/src/battle/effects/battle-clips.ts");
      const standby = visual.querySelector("img");
      const sprite = visual.querySelector("[data-enemy-atlas]");
      const atlas = new Image();
      atlas.src = sprite.dataset.enemyAtlas + "-attack.webp";
      await Promise.all([standby.decode(), atlas.decode()]);
      const box = visual.getBoundingClientRect();
      const animation = playClip(sprite, "attack", atlas);
      const cell = sprite.getBoundingClientRect();
      const canvas = Object.assign(document.createElement("canvas"), {
        width: Math.ceil(box.width),
        height: Math.ceil(box.height),
      });
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      function bounds() {
        let left = canvas.width,
          right = 0,
          bottom = 0;
        const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        for (let i = 0; i < rgba.length / 4; i++) {
          if (rgba[i * 4 + 3] < 128) continue;
          const x = i % canvas.width;
          left = Math.min(left, x);
          right = Math.max(right, x);
          bottom = Math.max(bottom, Math.floor(i / canvas.width));
        }
        return { width: right - left + 1, bottom };
      }
      const scale = Math.min(
        box.width / standby.naturalWidth,
        box.height / standby.naturalHeight,
      );
      const width = standby.naturalWidth * scale,
        height = standby.naturalHeight * scale;
      ctx.drawImage(
        standby,
        (box.width - width) / 2,
        (box.height - height) / 2,
        width,
        height,
      );
      const idle = bounds();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(
        atlas,
        0,
        0,
        atlas.naturalWidth / 4,
        atlas.naturalHeight / 3,
        cell.x - box.x,
        cell.y - box.y,
        cell.width,
        cell.height,
      );
      const attack = bounds();
      animation.cancel();
      clearClip(sprite);
      return { idle, attack, aspect: cell.width / cell.height };
    });
  expect(sizes.aspect).toBeCloseTo(1, 3);
  expect(
    Math.abs(sizes.idle.width - sizes.attack.width) / sizes.idle.width,
  ).toBeLessThan(0.02);
  expect(Math.abs(sizes.idle.bottom - sizes.attack.bottom)).toBeLessThanOrEqual(
    1,
  );
});

test("switch cooldown counts three matching turns and the practice toggle changes it without a reset", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/practice?seed=1");
  const cooldown = page.getByRole("checkbox", {
    name: "Switch cooldown 3 turns",
  });
  await expect(cooldown).toBeChecked();
  await expect(page.locator("#b-switch-slots .b-pet-element")).toHaveText([
    "Fire",
    "Water",
    "Nature",
  ]);
  await page.locator('[data-actor="1"]').click();
  await settle(page);
  await expect(page.locator("#b-pet-stage .b-pet-element")).toHaveText("Water");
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

test("Practice Max Rage fills the gauge, enables Ultimate and can be used again", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/practice?seed=17011&renderer=dom");
  const fill = page.getByRole("button", { name: "Fill Rage to 100%" });
  const rage = page.locator("[data-rage]");
  const ultimate = page.locator("[data-ultimate]");
  const turn = page.locator("#b-turn");
  const board = () =>
    page.locator("[data-cell]").evaluateAll(
      (cells) => cells.map((cell) => cell.dataset.tile),
    );
  await expect(rage).toHaveText("0/100");
  await expect(ultimate).toBeDisabled();
  const initialBoard = await board();
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 667, height: 375 },
    { width: 1280, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await fill.click();
    await expect(rage).toHaveText("100/100");
    await expect(fill).toBeDisabled();
    await expect(ultimate).toBeEnabled();
    const fits = await page.locator("#b-rage").evaluate((panel) => {
      const meter = panel.querySelector(".b-rage-meter");
      return (
        panel.scrollWidth <= panel.clientWidth &&
        meter.getBoundingClientRect().width > 0
      );
    });
    expect(fits).toBe(true);
    expect(await board()).toEqual(initialBoard);
    await expect(turn).toHaveText("1");
    await ultimate.click();
    await settle(page);
    await expect(rage).toHaveText("0/100");
    await expect(fill).toBeEnabled();
  }
});

test("Rage earned from real matches enables the active pet's stronger Ultimate and consumes no mana", async ({
  page,
}, testInfo) => {
  await page.goto("/practice?seed=17011");
  await toggleBattleMotion(page);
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
  const mana = await page.locator('[data-mana="0"]').textContent();
  await toggleBattleMotion(page);
  await expect(page.locator(".b-pet-art")).toHaveCSS("animation-name", "b-fighter-idle");
  await page.screenshot({
    path: testInfo.outputPath("ultimate-ready.png"),
    fullPage: true,
  });
  // Record short-lived VFX at creation so polling cannot miss the cast.
  await page.evaluate(() => {
    window.ultimateEvidence = [];
    window.ultimateObserver = new MutationObserver((records) => {
      for (const record of records)
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches('[data-skill-type="ultimate"][data-vfx-phase="cast"]'))
            window.ultimateEvidence.push("cast");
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
  expect(evidence).toContain("cast");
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
    page.getByRole("heading", { name: "Practice Setup" }),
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
  await expect(page.locator(".b-pet-art")).toHaveCSS("animation-name", "b-fighter-idle");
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
      .locator(".b-skill-icon .pet-skill-art")
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundImage),
  ).toContain("/art/skills/pet-skills-chibi-v3.webp");
  const portrait = await page.locator(".b-pet-art").elementHandle();
  const first = await portrait.evaluate((el) => getComputedStyle(el).translate);
  await expect
    .poll(
      () => portrait.evaluate((el) => getComputedStyle(el).translate),
      { timeout: 5000 },
    )
    .not.toBe(first);
  await hint(page);
  expect(await portrait.evaluate((el) => el.isConnected)).toBe(true);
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
  await expect(page.locator('[data-hp="1"]')).toContainText("922 / 1,060");
  await page.locator('[data-actor="2"]').click();
  await settle(page);
  await expect(page.locator("#b-skills")).toContainText("Leaf Ward");
  await page.locator('[data-skill="2"]').click();
  await settle(page);
  await expect(page.locator('summary [data-guard="2"]')).toBeVisible();
  await expect(page.locator('[data-guard="2"]')).toContainText("144");
  await page.locator('[data-actor="0"]').click();
  await settle(page);
  await expect(page.locator('[data-mana="0"]')).toContainText("10/100");
  await expect(page.locator('[data-hp="0"]')).toContainText("870 / 1,000");
  await expect(page.locator('[data-skill="0"]')).toBeDisabled();
  await expect(page.locator("#b-turn")).toHaveText("1");
  await swapHint(page);
  await expect(page.locator("#b-turn")).toHaveText("2");
  await expect(page.locator("#b-message")).toContainText("shield expired");
  await expect(page.locator("#b-target-hud")).toContainText("∞ HP");
});

test("the ranked training dummy recoils and shows damage without losing HP", async ({
  page,
}) => {
  await page.goto("/practice");
  await page.locator("[data-settings]").click();
  await page.locator("[name=tier]").selectOption("armored");
  await page.getByRole("button", { name: "Start new session" }).click();
  const dummyTarget = page.locator("[data-target]");
  await expect(dummyTarget).toHaveCount(1);
  const dummyArt = dummyTarget.locator(".b-enemy-visual");
  const resting = await dummyArt.boundingBox();
  await page.locator('[data-skill="0"]').click();
  // Sample the short recoil on an animation frame, before slower text assertions.
  await page.waitForFunction((x) => {
    const sprite = document.querySelector("[data-target] .b-enemy-visual");
    return (
      sprite.getBoundingClientRect().x > x + 1 &&
      sprite.getAnimations().length > 0
    );
  }, resting.x);
  await expect(page.locator(".b-combat-number")).toHaveText("−146");
  await expect(page.locator(".b-combat-number")).toHaveCSS(
    "color",
    "rgb(229, 57, 53)",
  );
  const number = await page.locator(".b-combat-number").boundingBox(),
    dummy = await dummyTarget.boundingBox();
  expect(number.x + number.width / 2).toBeGreaterThan(dummy.x);
  expect(number.x + number.width / 2).toBeLessThan(dummy.x + dummy.width);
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
  const touch = await context.newCDPSession(page);
  const wheel = page.locator(".b-switch-wheel");
  const center = async (locator) => {
    const rect = await locator.boundingBox();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  };
  const startHold = async () => {
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [await center(wheel)] });
    await expect(wheel).toHaveAttribute("aria-expanded", "true");
  };
  const release = () => touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await startHold();
  await release();
  await expect(wheel).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#b-player-hud")).toContainText("Emberhorn");
  await startHold();
  await touch.send("Input.dispatchTouchEvent", {type: "touchMove", touchPoints: [await center(page.locator('[data-actor="1"]'))]});
  await release();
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
  await toggleBattleMotion(page);
  await settle(page);
  await expect(page.locator(".b-combat-fx")).toHaveCount(0);
  await expect(page.locator(".b-pet-art")).toHaveCSS("animation-name", "none");
  await page.locator('[data-actor="1"]').click();
  await settle(page);
  await expect(page.locator("#b-player-hud")).toContainText("Coralfin");
  await toggleBattleMotion(page);
  await expect(page.locator(".b-pet-art")).toHaveCSS("animation-name", "b-fighter-idle");
});

test("replacing the last pet and Reset preserve single-pet setup; practice remains reachable from home", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?preview=home");
  await page.getByRole("button", { name: "Practice", exact: true }).click();
  await expect(page).toHaveURL(/\/practice\?preview=board$/);
  await page.locator("[data-settings]").click();
  for (const index of [2, 1]) {
    await page.locator('[data-setup-slot="' + index + '"]').click();
    await page.getByRole("button", { name: "Remove pet" }).click();
  }
  await page.locator('[data-setup-slot="0"]').click();
  await expect(page.getByRole("button", { name: "Remove pet" })).toHaveCount(0);
  await page.locator('[data-setup-pet="coralfin"]').click();
  await page.locator(".b-setup-advanced summary").click();
  await page.locator("[name=hp]").selectOption("50");
  await page.locator("[name=mana]").selectOption("100");
  await page.getByRole("button", { name: "Start new session" }).click();
  await expect(page.locator("[data-actor]")).toHaveCount(1);
  await page.locator('[data-skill="0"]').click();
  await settle(page);
  await expect(page.locator('[data-hp="0"]')).toContainText("657 / 1,060");
  await page.locator("[data-reset]").click();
  await expect(page.locator('[data-hp="0"]')).toContainText("530 / 1,060");
  await expect(page.locator('[data-mana="0"]')).toContainText("100/100");
});

for (const width of [390, 1280]) test(`enemy announces one skill or ultimate before casting at ${width}px`, async ({ page }, testInfo) => {
  await page.setViewportSize({ width, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/?preview=campaign&realm=nature&demo=woods&battle=2");
  const warning = page.locator("[data-enemy-intent]");
  await expect(warning).toHaveText("MP 18 · Rage 0");
  await expect(
    page.getByRole("button", { name: "Fill Rage to 100%" }),
  ).toHaveCount(0);
  const advance = async () => {
    await page.clock.fastForward(45000);
    await settle(page);
  };
  await advance();
  await expect(warning).toHaveText("Next · Skill · Dew Splash");
  await expect(page.locator("#b-message")).not.toContainText("Dew Splash");
  await advance();
  await expect(page.locator("#b-message")).toContainText("Skill · Dew Splash");
  await advance();
  await advance();
  await expect(warning).toHaveText("Next · ULT · Bell Tide");
  await expect(warning).toBeInViewport();
  await expect(page.locator("#b-target-hud summary")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({path: testInfo.outputPath("enemy-warning.png")});
  await page.locator("#b-target-hud summary").click();
  await expect(page.locator("#b-target-hud .b-stat-details")).toContainText("100 Rage · Bell Tide · 165% ATK");
  await page.locator("#b-target-hud summary").click();
  await advance();
  await expect(page.locator("#b-message")).toContainText("Ultimate · Bell Tide");
  await expect(warning).toHaveText("Next · Skill · Dew Splash");
});

test("woods knockout opens the mobile reserve picker and resumes the battle", async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 850 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  // With only one living reserve the rules deploy it automatically. This fixture
  // explicitly brings two reserves so the player has a real choice after the KO.
  await page.addInitScript(() => sessionStorage.setItem("gemora.preview.team", "gem,leafwing,emberhorn"));
  await page.goto("/?preview=campaign&realm=nature&demo=woods&battle=8");
  // The boar has initiative. Wait for the player clock before skipping time.
  await settle(page);
  await expect(page.locator(".b-turn-clock b")).toHaveText("45s");
  // Let the enemy act through real turn timeouts. A fixed swap transcript becomes
  // stale when the enemy policy changes, although the reserve picker still works.
  let battle = createOpeningBattle(8, ["gem", "leafwing", "emberhorn"], undefined, undefined, WOODS_BALANCE_RULES);
  for (let turn = 0; battle.heroes[0].hp > 0 && turn < 30; turn++) {
    battle = expireTurn(battle).state;
    await page.clock.fastForward(45000);
    await settle(page);
    await expect(page.locator("#b-turn")).toHaveText(String(battle.turn));
  }
  expect(battle.heroes[0].hp).toBe(0);
  await expect(page.locator("[data-cell]").first()).toBeDisabled();
  await expect(page.locator(".b-switch-label")).toHaveText("Choose a pet");
  await page.locator('[data-actor="2"]').click();
  await settle(page);
  await expect(page.locator("#b-player-hud")).toContainText("Emberhorn");
  await expect(page.locator(".b-switch-wheel strong")).toHaveText("3");
  await expect(page.locator("[data-cell]").first()).toBeEnabled();
});

test("practice clock is unlimited and the pet wheel follows the mobile skill dock", async ({ page }) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.clock.install();
  await page.goto("/practice");
  const wheel = page.locator(".b-action-dock .b-switch-wheel");
  await expect(wheel).toBeVisible();
  await expect(page.locator("#b-pet-stage .b-pet-element")).toBeVisible();
  await wheel.press("Enter");
  const reserve = page.getByRole("button", { name: "Switch to Coralfin, Water" });
  await expect(reserve).toBeFocused();
  await expect(reserve.locator(".b-pet-element")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".b-turn-medal > span")).toBeHidden();
  await expect(page.locator("#b-turn")).toBeHidden();
  await expect(page.locator(".b-turn-clock")).toBeVisible();
  await expect(page.locator(".b-turn-clock")).toHaveCSS("border-left-width", "0px");
  await expect(page.locator(".b-turn-clock b")).toHaveText("∞");
  await page.clock.fastForward(60000);
  await expect(page.locator("#b-turn")).toHaveText("1");
  await page.setViewportSize({width: 844, height: 390});
  await expect(page.locator(".b-action-dock .b-switch-wheel")).toBeVisible();
  const scene = await page.locator("#b-dummy-stage").boundingBox();
  const board = await page.locator("#b-board").boundingBox();
  expect(board.x).toBeGreaterThan(scene.x + scene.width);
  await page.setViewportSize({width: 1080, height: 800});
  await expect(page.locator(".b-pet-side [data-actor]").first()).toBeVisible();
  await expect(page.locator("#b-turn")).toBeHidden();
  await expect(page.locator(".b-turn-clock")).toBeVisible();
});

test("PvE times out during an invalid swap and resolves from the original board", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const start = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
  await page.goto("/?preview=campaign&realm=nature&demo=woods&battle=2");
  const board = page.locator("#b-board");
  const clock = page.locator(".b-turn-clock b");
  await expect(board).toHaveAttribute("data-renderer", "pixi");
  await expect(clock).toHaveText("45s");

  const battle = createOpeningBattle(2, ["gem", "leafwing"], undefined, undefined, WOODS_BALANCE_RULES);
  const from = battle.board.findIndex((_, i) => i % 7 !== 6 && !swapTiles(battle, i, i + 1).ok);
  expect(from).toBeGreaterThanOrEqual(0);
  await page.clock.fastForward(44_900);
  await expect(clock).toHaveText("1s");
  await page.evaluate((index) => {
    document.querySelector(`[data-cell="${index}"]`).click();
    document.querySelector(`[data-cell="${index + 1}"]`).click();
  }, from);
  await expect(board).toHaveAttribute("aria-busy", "true");
  await page.clock.fastForward(100);
  await expect(clock).toHaveText("0s");
  await expect(page.locator("#b-message")).toHaveText("Enemy Turn");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await settle(page);
  const expired = expireTurn(battle).state;
  await expect(page.locator("#b-turn")).toHaveText(String(expired.turn));
  await expect(clock).toHaveText("45s");
  await expect(page.locator("#b-message")).toContainText("You lost your turn.");
  expect(await page.locator("[data-cell]").evaluateAll(cells => cells.map(cell => Number(cell.dataset.tile)))).toEqual(expired.board.map(tile => tile.id));
});

test("PvE clock expires once, gives the enemy its turn and resets to 45 seconds", async ({page}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/?preview=campaign&realm=nature&demo=woods&battle=2");
  const clock = page.locator(".b-turn-clock b");
  await expect(page.locator("#b-turn")).toBeVisible();
  await expect(clock).toHaveText("45s");
  const switched = switchHero(createOpeningBattle(2, ["gem", "leafwing"], undefined, undefined, WOODS_BALANCE_RULES), 1);
  const expired = expireTurn(switched.state);
  await page.clock.fastForward(36000);
  await expect(clock).toHaveText("9s");
  await page.getByRole("button", { name: "Pause battle" }).click();
  await page.clock.fastForward(45000);
  await expect(clock).toHaveText("9s");
  await page.getByRole("button", { name: "Resume" }).click();
  await page.locator('[data-actor="1"]').click();
  await settle(page);
  // A voluntary story switch spends the turn. The enemy moves both on switch
  // and on timeout, so compare the final board to the same two core commands.
  await expect(page.locator("#b-turn")).toHaveText(String(switched.state.turn));
  await expect(clock).toHaveText("45s");
  await page.clock.fastForward(45000);
  await expect(page.locator("#b-turn")).toHaveText(String(expired.state.turn));
  await settle(page);
  await expect(clock).toHaveText("45s");
  expect(await page.locator("[data-cell]").evaluateAll(c => c.map(el => Number(el.dataset.tile)))).toEqual(expired.state.board.map(tile => tile.id));
  await page.clock.fastForward(12000);
  await page.getByRole("button", { name: "Pause battle" }).click();
  await page.getByRole("button", { name: "Restart Battle" }).click();
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  await expect(clock).toHaveText("45s");
  await expect(page.locator("#b-turn")).toHaveText("1");
});
