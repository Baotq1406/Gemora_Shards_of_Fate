import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const files = new WeakMap();
    const decoded = new WeakMap();
    window.sfx = { ready: [], played: [], stopped: [] };
    const arrayBuffer = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = async function () {
      const bytes = await arrayBuffer.call(this);
      const cue = new URL(this.url, location.href).pathname.match(
        /\/audio\/sfx\/(.+)\.wav$/,
      )?.[1];
      if (cue) files.set(bytes, cue);
      return bytes;
    };
    const decode = BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData = async function (bytes) {
      const buffer = await decode.call(this, bytes);
      const cue = files.get(bytes);
      if (cue) {
        decoded.set(buffer, cue);
        window.sfx.ready.push(cue);
      }
      return buffer;
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const cue = decoded.get(this.buffer);
      if (cue) window.sfx.played.push(cue);
      start.apply(this, args);
    };
    const stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.stop = function (...args) {
      const cue = decoded.get(this.buffer);
      if (cue) window.sfx.stopped.push(cue);
      stop.apply(this, args);
    };
  });
});

const played = (page) => page.evaluate(() => window.sfx.played);
const ready = (page, prefix) =>
  page.evaluate(
    (prefix) => window.sfx.ready.filter((cue) => cue.startsWith(prefix)).length,
    prefix,
  );

test("Practice plays the same board cues with DOM and Pixi renderers", async ({
  page,
}) => {
  const board = page.locator("#b-board");
  const tile = (index) => page.locator(`[data-cell="${index}"]`);
  let expected;
  for (const renderer of ["dom", "pixi"]) {
    await page.goto(`/practice?seed=1&renderer=${renderer}`);
    await expect(board).toHaveAttribute("data-renderer", renderer);
    await page.keyboard.press("Tab");
    await expect.poll(() => ready(page, "board/")).toBe(9);

    await tile(0).click();
    await tile(1).click();
    await expect(board).toHaveAttribute("aria-busy", "false");
    expect(await played(page)).toEqual(["board/invalid"]);

    await tile(2).click();
    await tile(3).click();
    await expect(board).toHaveAttribute("aria-busy", "false");
    const cues = (await played(page)).slice(1);
    expect(cues[0]).toBe("board/swap");
    expect(cues[1]).toMatch(/^board\/(match|double|burst|prism)$/);
    expect(cues[2]).toBe("board/land");
    if (expected) expect(cues).toEqual(expected);
    expected = cues;
  }
});

test("buttons play one click for mouse and keyboard and respect mute", async ({
  page,
}) => {
  await page.goto("/?preview=home");
  await expect.poll(() => ready(page, "ui/tap")).toBe(1);

  await page.getByRole("button", { name: "Bag", exact: true }).click();
  const bag = page.getByRole("dialog", { name: "Bag", exact: true });
  await bag.locator('[data-tab="Items"]').press("Enter");
  await bag.getByRole("button", { name: "Close", exact: true }).click();
  expect(await played(page)).toEqual(["ui/tap", "ui/tap", "ui/tap"]);

  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await settings.getByRole("checkbox", { name: "Sound effects" }).uncheck();
  await settings.getByRole("button", { name: "Close", exact: true }).click();
  expect(await played(page)).toEqual(["ui/tap", "ui/tap", "ui/tap", "ui/tap"]);
});

test("Summon gives intro audio priority and cancels its cues on Skip", async ({
  page,
}) => {
  await page.goto("/?preview=home");
  const open = page.getByRole("button", { name: "Open Summon", exact: true });
  // Pin the frames so Skip can be clicked before natural completion.
  await page.addStyleTag({
    content:
      ".shrine-intro-scene, .shrine-card[data-phase=opening] * { animation-play-state: paused !important; }",
  });
  await open.click();
  await expect.poll(() => ready(page, "summon/")).toBe(12);
  await expect.poll(() => ready(page, "ui/tap")).toBe(1);

  const summon = page.locator('[data-action="one"]');
  const skipIntro = page.getByRole("button", { name: "Skip intro" });
  const stopped = () => page.evaluate(() => window.sfx.stopped);
  const beforeIntro = (await played(page)).length;
  await summon.click();
  await expect(skipIntro).toBeVisible();
  expect((await played(page)).slice(beforeIntro)).toEqual([
    "ui/tap",
    "summon/awaken",
    "summon/orbit",
    "summon/launch",
    "summon/portal",
  ]);
  expect(await stopped()).toContain("ui/tap");
  await skipIntro.click();
  expect(await stopped()).toContain("summon/portal");

  const beforeReveal = (await played(page)).length;
  await page.locator(".shrine-reveal-button").click();
  const reveal = (await played(page)).slice(beforeReveal);
  expect(reveal).toHaveLength(3);
  expect(reveal[0]).toBe("summon/lift");
  expect(reveal[1]).toMatch(/^summon\/(egg|chest)$/);
  expect(reveal[2]).toMatch(/^summon\/reveal-[345]$/);
  await page
    .getByRole("button", { name: "Skip", exact: true })
    .click();
  expect(await stopped()).toContain(reveal[2]);

  await page.getByRole("button", { name: "Done", exact: true }).click();
  const sound = page.getByRole("button", { name: "Game sound effects" });
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await page.reload();
  await open.click();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await summon.click();
  await expect(skipIntro).toBeVisible();
  expect(await played(page)).toEqual([]);
});

test.describe("touch sound feedback", () => {
  test.use({
    hasTouch: true,
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });

  test("Summon uses single click, gallery, and reward cues", async ({
    page,
  }) => {
    await page.goto("/?preview=home");
    await expect.poll(() => ready(page, "ui/tap")).toBe(1);
    await page.getByRole("button", { name: "Open Summon", exact: true }).tap();
    await expect.poll(() => ready(page, "summon/")).toBe(12);

    await page.getByRole("button", { name: "Rates", exact: true }).tap();
    expect(await played(page)).toEqual(["ui/tap", "ui/tap"]);
    await page.locator('[data-action="back"]:visible').tap();
    await page.getByRole("button", { name: "Next pet" }).tap();
    expect(await played(page)).toEqual([
      "ui/tap",
      "ui/tap",
      "ui/tap",
      "summon/gallery",
    ]);

    await page.locator('[data-action="one"]').tap();
    await page.getByRole("button", { name: /^Open (egg|chest) 1$/ }).tap();
    const cues = (await played(page)).slice(4);
    expect(cues).toHaveLength(2);
    expect(cues[0]).toBe("ui/tap");
    expect(cues[1]).toMatch(/^summon\/reveal-[345]$/);
  });
});
