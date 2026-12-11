import { expect, test } from "@playwright/test";

test("music crossfades, ducks during Summon, and has its own saved controls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const createSource = AudioContext.prototype.createMediaElementSource;
    const ramp = AudioParam.prototype.linearRampToValueAtTime;
    window.musicMedia = [];
    window.audioRamps = [];
    AudioContext.prototype.createMediaElementSource = function (media) {
      window.musicMedia.push(media);
      return createSource.call(this, media);
    };
    AudioParam.prototype.linearRampToValueAtTime = function (value, time) {
      window.audioRamps.push(value);
      return ramp.call(this, value, time);
    };
  });
  const playing = () =>
    page.evaluate(() =>
      window.musicMedia
        .filter((media) => !media.paused && media.currentTime > 0)
        .map((media) => new URL(media.src).pathname.split("/").pop()),
    );
  const only = (file) => expect.poll(playing).toEqual([file]);

  await page.goto("/?preview=home");
  const settingsButton = page.getByRole("button", {
    name: "Settings",
    exact: true,
  });
  await settingsButton.click();
  const settings = page.getByRole("dialog", { name: "Settings", exact: true });
  await only("gem-island.mp3");
  await settings.getByRole("slider", { name: "Music volume" }).fill("40");
  await expect(
    settings.getByRole("slider", { name: "SFX volume" }),
  ).toHaveValue("70");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Open Summon", exact: true }).click();
  await only("prism-shrine.ogg");
  await page.addStyleTag({
    content: ".shrine-intro-scene { animation-play-state: paused !important; }",
  });
  await page.locator('[data-action="one"]').click();
  const skipIntro = page.getByRole("button", { name: "Skip intro" });
  await expect(skipIntro).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.audioRamps.some((gain) => Math.abs(gain - 0.225) < 0.002),
      ),
    )
    .toBe(true);
  await skipIntro.click();
  await expect
    .poll(() => page.evaluate(() => window.audioRamps.at(-1)))
    .toBe(0.4);
  await only("prism-shrine.ogg");
  await page.evaluate(() => (window.audioRamps.length = 0));
  await page.locator(".shrine-reveal-button").click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.audioRamps.some((gain) => Math.abs(gain - 0.225) < 0.002),
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.keyboard.press("Escape");
  await only("gem-island.mp3");
  await page.evaluate(() => {
    const lobby = window.musicMedia.find((media) =>
      media.src.endsWith("gem-island.mp3"),
    );
    lobby.currentTime = lobby.duration - 0.15;
  });
  await expect
    .poll(() => page.evaluate(() => window.musicMedia[0].currentTime))
    .toBeLessThan(3);

  await settingsButton.click();
  await settings
    .getByRole("checkbox", { name: "Music", exact: true })
    .uncheck();
  await expect.poll(playing).toEqual([]);
  await expect(
    settings.getByRole("checkbox", { name: "Sound effects" }),
  ).toBeChecked();
  await page.reload();
  await settingsButton.click();
  await expect(
    settings.getByRole("checkbox", { name: "Music", exact: true }),
  ).not.toBeChecked();
  await expect(
    settings.getByRole("slider", { name: "Music volume" }),
  ).toHaveValue("40");

  await page.goto(
    "/?preview=campaign&realm=nature&demo=woods&battle=1&seed=17011",
  );
  await page.getByRole("button", { name: "Pause" }).click();
  await settingsButton.click();
  await settings.getByRole("checkbox", { name: "Sound effects" }).uncheck();
  await settings.getByRole("checkbox", { name: "Music", exact: true }).check();
  await only("fairy-battles.ogg");
});
