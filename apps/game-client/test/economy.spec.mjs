import { test, expect } from "@playwright/test";
import { legalMoves } from "@gemora/game-core";
import { createOpeningBattle, applyOpeningMove } from "@gemora/game-core/opening";
import { randomUUID } from "node:crypto";

test("claiming once updates the calendar and persists inventory eggs and wallet gold", async ({ page }) => {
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
    const events = page.getByRole("button", { name: "Events", exact: true });
    if (width === 390) await expect(events.locator(".h-mail-dot")).toBeVisible();
    await events.click();
    const calendar = page.getByRole("dialog", { name: "Events", exact: true });
    await expect(calendar.locator(".check-in-day")).toHaveCount(7);
    await expect(calendar.locator(".check-in-day").last()).toContainText(/[x×]30[x×]300/);
    if (width === 390) await calendar.getByRole("button", { name: "Claim Day 1" }).click();
    await expect(calendar.locator(".check-in-day").first()).toContainText("Claimed");
    await expect(calendar).toContainText(/Next reward in\s*\d{2}:\d{2}:\d{2}/);
    await expect(calendar.locator(".check-in-header")).toHaveCount(0);
    await calendar.getByRole("button", { name: "Close" }).click();
    await expect(events.locator(".h-mail-dot")).toBeHidden();
    await page.getByRole("button", { name: "Bag", exact: true }).click();
    await page.getByRole("button", {name:/^Items /}).click();
    await expect(page.getByRole("button", {name:/Rainbow Gacha Egg/})).toContainText("×10");
    await expect(page.locator('[data-wallet="gold"] strong').first()).toHaveText("100");
    await page.reload();
  }
});

test("Forge spends a verified Woods drop at +3 and carries the enhanced bonus into battle", async ({ page }) => {
  test.skip(!process.env.TEST_DATABASE_URL, "Requires the isolated backend");
  const post = (path,data) => page.request.post("/api/v1/"+path, {data,headers:{Origin:"http://localhost:8080"}});
  const uid = randomUUID().slice(0,8);
  const login = { email: "forge-"+uid+"@example.test",password:"Forest journey 2026!" };
  expect((await post("auth/register",login)).status()).toBe(201);
  expect((await post("auth/login",login)).status()).toBe(200);
  expect((await post("players/me/onboarding",{playerName:"Forge"+uid})).status()).toBe(200);
  await page.setViewportSize({width:390,height:844});
  await page.goto("/home");
  await page.getByRole("button",{name:"Forge",exact:true}).click();
  for (const name of ["Fang Charm","Ruby Lens"]) {
    await page.getByRole("button",{name,exact:true}).click();
    await page.locator("[data-dismantle]").click();
    await page.locator("[data-confirm]").click();
    await expect(page.getByRole("button",{name,exact:true})).toHaveCount(0);
  }
  await page.getByRole("button",{name:"Enhance",exact:true}).click();
  await page.getByRole("button",{name:"Wind Feather",exact:true}).click();
  await page.getByRole("button",{name:"Enhance to +1",exact:true}).click();
  await page.getByRole("button",{name:"Enhance to +2",exact:true}).click();
  await expect(page.getByRole("button",{name:"Enhance to +3",exact:true})).toBeDisabled();
  const encounter = await (await post("players/me/opening/start",{stage:1})).json();
  const complete = moves => post("players/me/opening/complete",{stage:1,battleId:encounter.battleId,moves});
  expect((await complete([])).status()).toBe(400);
  let state = createOpeningBattle(1,encounter.team,encounter.builds,encounter.seed);
  const moves = [];
  while (state.status === "active" && moves.length < 160) {
    const candidates = [["skill"],...legalMoves(state.board).map(([a,b])=>["swap",a,b])];
    const next = candidates.map(move=>({move,result:applyOpeningMove(state,move)}))
      .filter(turn=>turn.result.ok).sort((a,b)=>a.result.state.enemies[0].hp-b.result.state.enemies[0].hp)[0];
    moves.push(next.move);
    state=next.result.state;
  }
  expect(state.status).toBe("won");
  for (let i=0;i<2;i++) expect((await (await complete(moves)).json()).scalesGranted).toBe(1);
  await page.reload();
  await page.getByRole("button",{name:"Forge",exact:true}).click();
  await page.getByRole("button",{name:"Enhance",exact:true}).click();
  await page.getByRole("button",{name:"Wind Feather +2",exact:true}).click();
  await page.getByRole("button",{name:"Enhance to +3",exact:true}).click();
  await expect(page.getByRole("button",{name:"Wind Feather +3",exact:true})).toBeVisible();
  const home = await (await page.request.get("/api/v1/players/me/home")).json();
  expect(home.economy.inventory.some(i=>i.itemCode === "WILD_DRAKE_SCALE")).toBe(false);
  const gear = await (await page.request.get("/api/v1/players/me/equipment")).json();
  const feather = gear.find(i=>i.itemCode === "WIND_FEATHER");
  expect(feather.bonus.speedFlat).toBe(16);
  expect((await post("players/me/equipment",{species:"gem",slot:1,itemId:feather.id})).status()).toBe(200);
  const upgraded = await (await post("players/me/opening/start",{stage:1})).json();
  expect(upgraded.builds.gem.speed).toBe(encounter.builds.gem.speed+16);
});
