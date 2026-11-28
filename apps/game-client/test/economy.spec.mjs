import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("bag shows the persisted daily gift after a reload", async ({ page }) => {
  test.skip(!process.env.TEST_DATABASE_URL, "Requires the isolated backend");
  const suffix = randomUUID().slice(0, 8);
  const post = (path, data) =>
    page.request.post("/api/v1/" + path, {
      data,
      headers: { Origin: "http://localhost:8080" },
    });
  const account = { email: `bag-${suffix}@example.test`, password: "Forest journey 2026!" };
  expect((await post("auth/register", account)).status()).toBe(201);
  expect((await post("auth/login", account)).status()).toBe(200);
  expect((await post("players/me/onboarding", { playerName: "Bag" + suffix })).status()).toBe(200);
  await page.goto("/home");
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.getByRole("button", { name: "Bag", exact: true }).click();
    await expect(page.locator(".h-service-card").filter({hasText:"Prism Stones"}).locator("strong")).toHaveText("3");
    await expect(page.locator(".h-service-card").filter({hasText:"Gold"}).locator("strong")).toHaveText("0");
    await page.reload();
  }
});
