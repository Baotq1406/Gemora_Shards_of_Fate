import { test, expect } from "@playwright/test";

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [1280, 720],
]) {
  test(`illustrated element guide fits at ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto("/?preview=home");
    const guide = page.getByRole("button", { name: "Guide", exact: true });
    await guide.click();
    const dialog = page.getByRole("dialog", { name: "Element guide" });
    await expect(
      dialog.getByRole("img", {
        name: "Fire beats Nature, Nature beats Water, Water beats Fire",
      }),
    ).toBeVisible();
    await expect(dialog.locator("figcaption")).toContainText("Against the arrows ×0.80");
    await expect(
      dialog.getByRole("img", {
        name: "Light and Dark each deal ×1.25 damage to the other",
      }),
    ).toBeVisible();
    await expect(dialog.locator(".eg-neutral")).toContainText("Gem · Normal");
    await expect(dialog.locator(".eg-neutral b")).toHaveText("×1");
    expect(
      await dialog.evaluate(
        (el) =>
          el.scrollHeight <= el.clientHeight &&
          el.scrollWidth <= el.clientWidth,
      ),
    ).toBe(true);
    await expect(dialog).toBeInViewport({ ratio: 1 });
    await dialog.screenshot({ path: info.outputPath("guide.png") });
    await page.keyboard.press("Escape");
    await expect(guide).toBeFocused();
  });
}
