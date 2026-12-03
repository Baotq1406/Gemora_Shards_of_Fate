import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import { preview } from "vite";
import { chromium } from "@playwright/test";

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl || !new URL(testUrl).pathname.endsWith("_test")) {
  throw new Error(
    "Set TEST_DATABASE_URL to the prepared, separate _test database.",
  );
}
const root = fileURLToPath(new URL("../", import.meta.url));
const serverRoot = fileURLToPath(
  new URL("../../game-server/", import.meta.url),
);
let backend;
let site;
let browser;
let origin;

before(async () => {
  const reservation = createServer();
  await new Promise((resolve) => reservation.listen(0, "127.0.0.1", resolve));
  const port = reservation.address().port;
  await new Promise((resolve) => reservation.close(resolve));
  const api = `http://127.0.0.1:${port}`;
  site = await preview({
    root,
    configFile: root + "vite.config.ts",
    preview: {
      host: "127.0.0.1",
      port: 0,
      open: false,
      proxy: { "/api": { target: api, changeOrigin: true } },
    },
  });
  origin = `http://127.0.0.1:${site.httpServer.address().port}`;
  backend = spawn(process.execPath, ["dist/src/index.js"], {
    cwd: serverRoot,
    stdio: "ignore",
    env: {
      ...process.env,
      NODE_ENV: "test",
      DATABASE_URL: testUrl,
      HOST: "127.0.0.1",
      PORT: String(port),
      ADMIN_ORIGIN: origin,
      APP_ORIGIN: "http://localhost:8080",
      API_DOCS_ENABLED: "false",
      GOOGLE_CLIENT_ID: "",
      GOOGLE_CLIENT_SECRET: "",
      GOOGLE_REDIRECT_URI: "",
    },
  });
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    if (backend.exitCode !== null)
      throw new Error("QA API exited during startup.");
    try {
      ready = (await fetch(api + "/api/v1/health/ready")).ok;
    } catch {
      /* Startup is still in progress. */
    }
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assert.ok(ready, "QA API did not become ready.");
  browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
  });
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (backend && backend.exitCode === null) {
    backend.kill();
    await new Promise((resolve) => backend.once("exit", resolve));
  }
});

const id = (index) =>
  `a1100000-0000-4000-8000-${String(index).padStart(12, "0")}`;
async function signIn(page) {
  await page
    .getByLabel("Email", { exact: true })
    .fill("qa.players.admin@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("Gemora-QA-only-2026!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("heading", { name: "Players", exact: true }).waitFor();
}
async function search(page, text) {
  await page.getByRole("textbox", { name: "Search players" }).fill(text);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page
    .getByText("Loading players…", { exact: true })
    .waitFor({ state: "hidden" });
}

for (const width of [1366, 390]) {
  test(`real player lookup, profile navigation and recovery at ${width}px`, async () => {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      locale: "vi-VN",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    try {
      await page.goto(origin + "/?page=players");
      await signIn(page);
      if (width === 390) {
        const field = await page
          .getByRole("textbox", { name: "Search players" })
          .boundingBox();
        assert.ok(
          field && field.width >= width - 110,
          "Mobile search should fill the form width.",
        );
      }
      await page
        .getByText("25 accounts on this page", { exact: true })
        .waitFor();
      assert.equal(
        await page.getByText("Sample data", { exact: true }).count(),
        0,
      );
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await page
        .getByText("8 accounts on this page", { exact: true })
        .waitFor();
      await page.reload();
      await page
        .getByText("8 accounts on this page", { exact: true })
        .waitFor();
      await page.screenshot({
        path: fileURLToPath(
          new URL(
            `../../../test-results/admin-players-${width}.png`,
            import.meta.url,
          ),
        ),
        animations: "disabled",
      });
      await page
        .getByText("8 accounts on this page", { exact: true })
        .waitFor();
      await page.getByRole("button", { name: "Previous", exact: true }).click();
      await page
        .getByText("25 accounts on this page", { exact: true })
        .waitFor();

      await search(page, " QA.PLAYERS.NO-PROFILE@EXAMPLE.TEST ");
      await page.getByRole("button", { name: "View profile" }).click();
      let panel = page.getByRole("dialog");
      await panel.getByText("No character created", { exact: true }).waitFor();
      await panel
        .getByText("qa.players.no-profile@example.test", { exact: true })
        .waitFor();
      await page.reload();
      await panel.getByText("No character created", { exact: true }).waitFor();
      await panel.getByRole("button", { name: "Back to players" }).click();
      await panel.waitFor({ state: "hidden" });
      assert.equal(
        await page
          .getByRole("textbox", { name: "Search players" })
          .inputValue(),
        "QA.PLAYERS.NO-PROFILE@EXAMPLE.TEST",
      );
      await page.goForward();
      await panel.getByText("No character created", { exact: true }).waitFor();
      await page.goBack();
      await panel.waitFor({ state: "hidden" });

      await search(page, "bẢo".normalize("NFD"));
      await page
        .getByText("2 accounts on this page", { exact: true })
        .waitFor();
      await page
        .getByRole("row")
        .filter({ hasText: "QA Bảo_Long" })
        .getByRole("button", { name: "View profile" })
        .click();
      await panel.getByText("1,500", { exact: true }).waitFor();
      await panel.getByText("Level 4 · Team slot 2", { exact: true }).waitFor();
      assert.equal(await panel.getByRole("listitem").count(), 6);
      await page.screenshot({
        path: fileURLToPath(
          new URL(
            `../../../test-results/admin-profile-${width}.png`,
            import.meta.url,
          ),
        ),
        animations: "disabled",
      });
      await panel.getByRole("button", { name: "Refresh profile" }).click();
      await panel.getByText("1,500", { exact: true }).waitFor();
      await panel.getByRole("button", { name: "Close profile" }).click();

      await search(page, id(5));
      await page.getByRole("button", { name: "View profile" }).click();
      const funds = panel.getByRole("region", { name: "Gold and gacha items" });
      assert.deepEqual(await funds.locator("dd").allTextContents(), ["0", "0"]);
      await panel.getByRole("button", { name: "Close profile" }).click();
      await search(page, id(7));
      await page.getByRole("button", { name: "View profile" }).click();
      await panel.getByText("No pets owned.", { exact: true }).waitFor();
      await panel.getByText("No equipment owned.", { exact: true }).waitFor();
      await panel.getByText("Not initialized", { exact: true }).waitFor();
      await panel.getByRole("button", { name: "Close profile" }).click();

      await search(page, "");
      await page
        .getByLabel("Account status", { exact: true })
        .selectOption("LOCKED");
      await page.getByText("QA Locked", { exact: true }).waitFor();
      await page
        .getByLabel("Character status", { exact: true })
        .selectOption("NEEDS_PROFILE");
      await page.getByText("No players found.", { exact: true }).waitFor();
      await page
        .getByLabel("Character status", { exact: true })
        .selectOption("");
      await page.getByText("QA Locked", { exact: true }).waitFor();

      await page.route(
        "**/api/v1/admin/players?*",
        (route) => route.fulfill({ status: 500, json: {} }),
        { times: 1 },
      );
      await page.getByRole("button", { name: "Refresh", exact: true }).click();
      await page
        .getByRole("alert")
        .getByText("Unable to load player data. Try again.")
        .waitFor();
      await page.getByRole("button", { name: "Retry", exact: true }).click();
      await page.getByText("QA Locked", { exact: true }).waitFor();
      await page.route("**/api/v1/admin/players?*", (route) => route.abort(), {
        times: 1,
      });
      await page.getByRole("button", { name: "Refresh", exact: true }).click();
      await page
        .getByText(
          "Connection interrupted. Check your connection and try again.",
          { exact: true },
        )
        .waitFor();
      await page.getByRole("button", { name: "Retry", exact: true }).click();
      await page.getByText("QA Locked", { exact: true }).waitFor();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "Mobile page must fit the viewport.",
      );

      await page.goto(
        origin + "/?page=players&player=00000000-0000-4000-8000-000000000000",
      );
      await panel
        .getByText("Player account not found.", { exact: true })
        .waitFor();
      await panel.getByRole("button", { name: "Back to players" }).click();
      await panel.waitFor({ state: "hidden" });
      await page.route(
        "**/api/v1/admin/players?*",
        (route) => route.fulfill({ status: 403, json: {} }),
        { times: 1 },
      );
      await page.getByRole("button", { name: "Refresh", exact: true }).click();
      await page
        .getByText("Access denied. An administrator account is required.", {
          exact: true,
        })
        .waitFor();
      await page.getByRole("button", { name: "Retry", exact: true }).click();
      await page
        .getByText("25 accounts on this page", { exact: true })
        .waitFor();
      await page.route(
        "**/api/v1/admin/players?*",
        (route) => route.fulfill({ status: 401, json: {} }),
        { times: 1 },
      );
      await page.getByRole("button", { name: "Refresh", exact: true }).click();
      await page.getByRole("heading", { name: "Admin sign in" }).waitFor();
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });
}
