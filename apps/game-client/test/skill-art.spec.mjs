import { test, expect } from "@playwright/test";
import path from "node:path";

test("skill pose atlases keep transparent corners and grid gutters", async ({
  page,
}) => {
  await page.goto("/practice?seed=17011");
  const edges = await page.evaluate(async () => {
    const { skillPose } = await import("/src/battle/effects/skill-art.ts");
    return Promise.all(
      ["glimwing", "noctyra"].map(async (species) => {
        const pose = skillPose(species, false);
        const image = new Image();
        image.src = pose.src;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0);
        return [
          [0, 0],
          [canvas.width - 1, 0],
          [0, canvas.height - 1],
          [canvas.width - 1, canvas.height - 1],
          [Math.floor(canvas.width / pose.columns), 2],
        ].map(([x, y]) => context.getImageData(x, y, 1, 1).data[3]);
      }),
    );
  });
  for (const alpha of edges.flat()) expect(alpha).toBeLessThan(10);
});

test("effect atlas has 25 populated cells and transparent gutters", async ({
  page,
}) => {
  await page.goto("/practice");
  const cells = await page.evaluate(async () => {
    const { SKILL_VFX_ATLAS } =
      await import("/src/battle/effects/skill-vfx.ts");
    const image = new Image();
    image.src = SKILL_VFX_ATLAS;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const size = image.naturalWidth / 5;
    return Array.from({ length: 25 }, (_, i) => {
      const x = (i % 5) * size;
      const y = Math.floor(i / 5) * size;
      const data = ctx.getImageData(x, y, size, size).data;
      let solid = 0;
      let gutter = 0;
      for (let row = 0; row < size; row++)
        for (let col = 0; col < size; col++) {
          const alpha = data[(row * size + col) * 4 + 3];
          if (alpha > 128) solid++;
          if (
            (row < 4 || row >= size - 4 || col < 4 || col >= size - 4) &&
            alpha > 8
          )
            gutter++;
        }
      return { solid, gutter };
    });
  });
  for (const { solid, gutter } of cells) {
    expect(solid).toBeGreaterThan(1000);
    expect(gutter).toBe(0);
  }
});

test("Leafwing shield follows the recipient and reacts to a fully blocked hit", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/practice?seed=17011");
  await page
    .getByRole("button", { name: "Practice Setup", exact: true })
    .click();
  for (const index of [1, 0]) {
    await page.locator('[data-setup-slot="' + index + '"]').click();
    await page.getByRole("button", { name: "Remove pet" }).click();
  }
  await page.locator(".b-setup-advanced summary").click();
  await page.locator('[name="mana"]').selectOption("100");
  await page.getByRole("button", { name: "Start new session" }).click();
  const leafWard = page.getByRole("button", { name: /Leaf Ward/ });
  if (!(await leafWard.count())) {
    await page.locator(".b-switch-wheel").press("Enter");
    await page.getByRole("button", { name: /Switch to Leafwing/ }).click();
  }
  await leafWard.click();
  const forming = page.locator(
    '[data-vfx-sprite="leaf"][data-vfx-phase="impact"]',
  );
  await expect(forming).toBeAttached();
  await forming.evaluate(async (node) => {
    const animation = node.getAnimations()[0];
    animation.pause();
    animation.currentTime = 115;
    await animation.ready;
  });
  await page.screenshot({
    path: testInfo.outputPath("leaf-ward-forming-mobile.png"),
  });
  await forming.evaluate((node) => node.getAnimations()[0].play());
  await expect(page.locator(".b-vfx-shield")).toHaveAttribute(
    "data-vfx-sprite",
    "leaf",
  );
  await expect(page.locator("#b-board")).toHaveAttribute("aria-busy", "false");
  await page.screenshot({
    path: testInfo.outputPath("leaf-ward-mobile.png"),
    fullPage: true,
  });

  const corePath =
    "/@fs/" +
    path.resolve("../../packages/game-core/src/index.ts").replaceAll("\\", "/");
  const evidence = await page.evaluate(async (corePath) => {
    const core = await import(corePath);
    const { createBattleMotion } =
      await import("/src/battle/effects/battle-motion.ts");
    const { renderPracticeHud } = await import("/src/battle/ui/practice-ui.ts");
    const root = document.querySelector(".board-page");
    const options = {
      ...core.DEFAULT_PRACTICE,
      pets: ["leafwing", "gem"],
      sparring: true,
      mana: 100,
      switchCooldown: false,
    };
    const initial = core.createPractice(17011, options);
    const leafy = core.useSkill(initial, 0).state;
    const switched = core.switchHero(leafy, 1).state;
    const guarded = core.useSkill(switched, 1).state;
    guarded.heroes[1].guard += 20;
    guarded.heroes[1].def = 0;
    guarded.heroes[1].dodgeRateBp = 0;
    guarded.enemies[0].atk = 30;
    delete guarded.practice;
    const after = core
      .expireTurn(guarded)
      .frames.find((frame) => frame.effects.some((effect) => effect.blocked));
    const blocked = after.effects.find((effect) => effect.blocked);
    renderPracticeHud(root, after.state, false, options);
    const activeShield = root.querySelector(".b-vfx-shield").dataset.vfxSprite;
    const layers = [
      ...root.querySelectorAll(
        '[data-actor="1"] .b-vfx-badges [data-vfx-sprite]',
      ),
    ].map((node) => node.dataset.vfxSprite);
    const controller = new AbortController();
    const motion = createBattleMotion(root, () => true, controller.signal);
    motion.sync();
    const flashes = [];
    const fragments = [];
    const observer = new MutationObserver((records) => {
      for (const { addedNodes } of records)
        for (const node of addedNodes) {
          if (
            node instanceof HTMLElement &&
            node.dataset.vfxPhase?.startsWith("shield-")
          )
            flashes.push([node.dataset.vfxSprite, node.dataset.vfxPhase]);
          if (
            node instanceof HTMLElement &&
            node.dataset.vfxPhase === "fragment"
          )
            fragments.push(node.dataset.vfxSprite);
        }
    });
    observer.observe(document.body, { childList: true });
    await motion.show(after, undefined, guarded);
    const leafOnly = structuredClone(guarded);
    const recipient = leafOnly.heroes[leafOnly.actor];
    recipient.shields = [{ source: "Leafwing", amount: 12 }];
    recipient.guard = recipient.persistentGuard = 12;
    const depleted = core
      .expireTurn(leafOnly)
      .frames.find((frame) => frame.effects.some((effect) => effect.blocked));
    renderPracticeHud(root, depleted.state, false, options);
    await motion.show(depleted, undefined, leafOnly);
    observer.disconnect();
    controller.abort();
    return { activeShield, layers, flashes, fragments, damage: blocked.amount };
  }, corePath);
  expect(evidence.activeShield).toBe("leaf");
  expect(evidence.layers).toEqual(["leaf", "crystal"]);
  expect(evidence.flashes).toContainEqual(["guard", "shield-break"]);
  expect(evidence.flashes).toContainEqual(["leaf", "shield-block"]);
  expect(evidence.flashes).toContainEqual(["leaf", "shield-break"]);
  expect(evidence.fragments).toEqual([
    "guard",
    "guard",
    "leaf",
    "leaf",
    "leaf",
  ]);
  expect(evidence.damage).toBe(0);
});

// Exercise real reducer frames so zero-value statuses and reserve targets pass
// through the same presentation API as Practice and PvE.
for (const width of [1280, 390]) {
  test(`all 22 pet spells have distinct icons and cancel cleanly at ${width}px`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height: 844 });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("response", (response) => {
      if (response.url().includes("/art/") && response.status() >= 400)
        errors.push(response.url());
    });
    await page.goto("/practice?seed=17011");
    await expect(page.locator("#b-board")).toHaveAttribute(
      "aria-busy",
      "false",
    );
    const corePath =
      "/@fs/" +
      path
        .resolve("../../packages/game-core/src/index.ts")
        .replaceAll("\\", "/");
    const results = await page.evaluate(async (corePath) => {
      const core = await import(corePath);
      const { createBattleMotion } =
        await import("/src/battle/effects/battle-motion.ts");
      const { renderPracticeHud } =
        await import("/src/battle/ui/practice-ui.ts");
      const { battleDetails } = await import("/src/team/pet-profile.ts");
      const { SKILL_ART } = await import("/src/battle/effects/skill-art.ts");
      const root = document.querySelector(".board-page");
      const results = [];
      for (const species of Object.keys(SKILL_ART)) {
        for (const ultimate of [false, true]) {
          const allies = ["gem", "coralfin", "leafwing"].filter(
            (s) => s !== species,
          );
          const state = core.createPractice(17011, {
            ...core.DEFAULT_PRACTICE,
            pets: [species, ...allies.slice(0, 2)],
            mana: 100,
            hpPercent: 50,
            count: 3,
          });
          state.rage = 100;
          state.target = 2;
          const outcome = ultimate
            ? core.useUltimate(state)
            : core.useSkill(state, 0);
          if (!outcome.ok) throw Error(species + " rejected");
          const frame = outcome.frames.find((frame) => frame.stage === "skill");
          renderPracticeHud(
            root,
            frame.state,
            false,
            frame.state.practice.options,
          );
          const controller = new AbortController();
          const motion = createBattleMotion(
            root,
            () => true,
            controller.signal,
          );
          motion.sync();
          const seen = new Set();
          const sprites = new Set();
          const observer = new MutationObserver((entries) => {
            for (const entry of entries)
              for (const node of entry.addedNodes) {
                if (node instanceof HTMLElement && node.dataset.spell) {
                  seen.add(node.dataset.spell);
                  sprites.add(node.dataset.vfxSprite);
                }
              }
          });
          observer.observe(document.body, { subtree: true, childList: true });
          const before = JSON.stringify(frame.state);
          const cast = motion.show(frame);
          const fighter = root.querySelector(".b-pet-motion");
          const castTransforms = fighter
            .getAnimations()
            .flatMap((animation) =>
              animation.effect
                .getKeyframes()
                .map((keyframe) => keyframe.transform),
            )
            .filter(Boolean);
          await cast;
          observer.disconnect();
          controller.abort();
          const icons = [
            ...root.querySelectorAll("#b-skills [data-skill-art]"),
          ].map((n) => n.dataset.skillArt);
          const roster = battleDetails(species, [], 1);
          results.push({
            species,
            ultimate,
            visible: seen.has(species),
            castTransforms,
            vfx: [...sprites],
            icons,
            cardWidth: root
              .querySelector(".b-active-skill")
              .getBoundingClientRect().width,
            cardHeight: root
              .querySelector(".b-active-skill")
              .getBoundingClientRect().height,
            roster:
              roster.includes(species + "-normal") &&
              roster.includes(species + "-ultimate"),
            unchanged: before === JSON.stringify(frame.state),
            remaining: document.querySelectorAll(
              ".b-combat-fx,.b-skill-pose,.has-skill-pose,.has-atlas,.is-acting",
            ).length,
          });
        }
      }
      return results;
    }, corePath);
    expect(results).toHaveLength(22);
    expect(new Set(results.map((result) => result.vfx[0])).size).toBe(22);
    for (const result of results) {
      expect(result.visible, JSON.stringify(result)).toBe(true);
      expect(result.castTransforms.length).toBeGreaterThan(0);
      expect(result.castTransforms.join(" ")).not.toMatch(/scale/);
      expect(result.icons).toEqual([
        result.species + "-normal",
        result.species + "-ultimate",
      ]);
      expect(result.roster).toBe(true);
      expect(result.unchanged).toBe(true);
      expect(result.remaining).toBe(0);
      expect(result.cardWidth, JSON.stringify(result)).toBeGreaterThan(100);
      expect(result.cardHeight, JSON.stringify(result)).toBeLessThan(160);
    }
    expect(errors).toEqual([]);
    await page.screenshot({
      path: testInfo.outputPath("pet-skills.png"),
      fullPage: true,
    });
  });
}
