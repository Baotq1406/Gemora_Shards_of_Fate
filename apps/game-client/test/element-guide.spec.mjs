import { test, expect } from "@playwright/test";

for (const width of [360, 1280]) {
  test(`element guide shows the read-only matchup table at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 });
    await page.goto("/?preview=home");
    const guide = page.getByRole("button", { name: "Guide", exact: true });
    await guide.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("table")).toBeVisible();
    await expect(dialog.getByRole("row")).toHaveCount(6);
    await expect(dialog).toContainText("Gem deals and receives ×1");
    await expect(dialog).toContainText("Light and Dark deal ×1.25 in both directions");
    await expect(dialog.getByRole("button")).toHaveCount(1);
    await expect(dialog.getByRole("combobox")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(guide).toBeFocused();
  });
}
