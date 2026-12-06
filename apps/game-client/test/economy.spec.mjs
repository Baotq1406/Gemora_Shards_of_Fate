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

test("Forge spends a Woods scale at +3 and carries the enhanced bonus into battle", async ({ page }) => {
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
  const victory = (await (await complete(moves)).json()).victory;
  expect(victory.prizes).toEqual([{kind:"ticket",quantity:10}]);
  expect((await (await complete(moves)).json()).victory).toEqual(victory);
  const replay = await post("players/me/opening/complete", {stage:1,battleId:encounter.battleId.toUpperCase(),moves});
  expect((await replay.json()).victory).toEqual(victory);
  // The scale roll itself is deterministic in the database integration suite.
  const { Client } = await import("pg");
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    const home = await (await page.request.get("/api/v1/players/me/home")).json();
    await db.query('INSERT INTO "InventoryStack" ("profileId", "itemCode", quantity) VALUES ($1, $2, 1)',
      [home.player.id, "WILD_DRAKE_SCALE"]);
  } finally { await db.end(); }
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

test("account inventory snapshot and pet feed persist through retry and reload", async ({page}) => {
 test.skip(!process.env.TEST_DATABASE_URL,"Requires isolated backend");
 const {Client}=await import("pg");
 const db=new Client({connectionString:process.env.TEST_DATABASE_URL});
 await db.connect();
 const post=(path,data)=>page.request.post("/api/v1/"+path,{data,headers:{Origin:"http://localhost:8080"}});
 const suffix=randomUUID().slice(0,8), credentials={email:"growth-"+suffix+"@example.test",password:"Forest journey 2026!"};
 let userId;
 try {
  expect((await post("auth/register",credentials)).status()).toBe(201);
  const login=await (await post("auth/login",credentials)).json();
  userId=login.user.id;
  await post("players/me/onboarding",{playerName:"Grow"+suffix});
  const home=await (await page.request.get("/api/v1/players/me/home")).json();
  await db.query('INSERT INTO "InventoryStack" ("profileId","itemCode",quantity) VALUES ($1,$2,1)',[home.player.id,"PET_EXP_BERRY_SMALL"]);
  const snapshot=await (await page.request.get("/api/v1/players/me/inventory")).json();
  expect(snapshot.equipment.used).toBe(4);
  expect(snapshot.items.used).toBe(1);
  await page.setViewportSize({width:390,height:844});
  await page.goto("/home");
  await page.getByRole("button",{name:"Pets",exact:true}).click();
  await page.locator('[data-pick="gem"]').click();
  await page.getByRole("button",{name:"Level Up",exact:true}).click();
  await page.getByRole("button",{name:"Add one Small EXP Berry",exact:true}).click();
  const stat = key => page.locator(`.gear-compare [data-stat="${key}"] dd`);
  for (const [key, change] of Object.entries({
    maxHp: "1000 → 1020",
    atk: "115 → 117",
    speed: "100 → 100.1",
    critRateBp: "5% → 5.1%",
    critDamageBp: "150% → 150.25%",
    dodgeRateBp: "0% → 0.05%",
  })) {
    await expect(stat(key)).toHaveText(change);
  }
  await page.route('**/pets/gem/feed', async route => {
    const response=await route.fetch();
    expect(response.status()).toBe(200);
    await route.abort('failed');
  },{times:1});
  await page.getByRole("button",{name:"Use berries",exact:true}).click();
  await expect(page.locator('dialog.gear-picker [role="status"]')).toContainText('Connection interrupted');
  await page.getByRole("button",{name:"Use berries",exact:true}).click();
  await expect(page.locator(".pet-identity")).toContainText("Level 2");
  await page.reload();
  await page.getByRole("button",{name:"Pets",exact:true}).click();
  await page.locator('[data-pick="gem"]').click();
  await expect(page.locator(".pet-identity")).toContainText("Level 2");
  const ticket=await (await post("players/me/opening/start",{stage:1})).json();
  expect(ticket.builds.gem.atk).toBe(117);
  expect(ticket.builds.gem.maxHp).toBe(1020);
  expect(ticket.builds.gem).toMatchObject({
    speed: 100.1, critRateBp: 510, critDamageBp: 15025, dodgeRateBp: 5,
  });
 }finally{if(userId)await db.query('DELETE FROM "User" WHERE id=$1',[userId]);await db.end();}
});

test("pet ascension previews held EXP and level 60 keeps profile and PvE stats in sync", async ({ page, baseURL }) => {
  test.skip(!process.env.TEST_DATABASE_URL, "Requires isolated backend");
  const { Client } = await import("pg");
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  const post = (path, data) => page.request.post("/api/v1/" + path, {
    data,
    headers: { Origin: baseURL },
  });
  const suffix = randomUUID().slice(0, 8);
  const credentials = { email: "pet-cap-" + suffix + "@example.test", password: "Forest journey 2026!" };
  let userId;
  try {
    expect((await post("auth/register", credentials)).status()).toBe(201);
    userId = (await (await post("auth/login", credentials)).json()).user.id;
    expect((await post("players/me/onboarding", { playerName: "Cap" + suffix })).status()).toBe(200);
    const { player } = await (await page.request.get("/api/v1/players/me/home")).json();
    const prior = await (await post("players/me/opening/start", { stage: 1 })).json();
    await db.query(
      'INSERT INTO "OwnedPet" ("profileId", species, level, "levelCap", exp) VALUES ($1, $2, 50, 50, 5000)',
      [player.id, "noctyra"],
    );
    await db.query(
      'UPDATE "OwnedPet" SET level=59, "levelCap"=60, exp=5800 WHERE "profileId"=$1 AND species=$2',
      [player.id, "gem"],
    );
    await db.query(
      'UPDATE "OwnedEquipment" SET level=9, "equippedSpecies"=$2, "equipSlot"=1 WHERE "profileId"=$1 AND "itemCode"=$3',
      [player.id, "gem", "FANG_CHARM"],
    );
    await db.query(
      'INSERT INTO "InventoryStack" ("profileId", "itemCode", quantity) VALUES ($1, $2, 1), ($1, $3, 2)',
      [player.id, "PET_CAP_CRYSTAL_50", "PET_EXP_BERRY_SMALL"],
    );
    const button = name => page.getByRole("button", { name, exact: true });
    await page.goto("/home");
    await button("Pets").click();
    await page.locator('[data-pick="noctyra"]').click();
    await button("Ascend").click();
    await expect(page.locator('.gear-compare [data-stat="maxHp"] dd')).toHaveText("1686 → 1702");
    await expect(page.locator('.gear-compare [data-stat="critRateBp"] dd')).toHaveText("18.37% → 18.5%");
    await button("Use crystal").click();
    await expect(page.locator(".pet-identity")).toContainText("Level 51");
    await page.locator("[data-back]").click();
    await page.locator('[data-pick="gem"]').click();
    await button("Level Up").click();
    await button("Add one Small EXP Berry").click();
    await expect(page.locator('.gear-compare [data-stat="maxHp"] dd')).toHaveText("2189 → 2209");
    await expect(page.locator('.gear-compare [data-stat="atk"] dd')).toHaveText("319 → 322");
    await expect(page.locator('.gear-compare [data-stat="dodgeRateBp"] dd')).toHaveText("2.9% → 2.95%");
    await button("Use berries").click();
    await expect(page.locator(".pet-identity")).toContainText("Level 60 · MAX");
    await expect(button("Level Up")).toHaveCount(0);
    await expect(page.locator(".pet-stats")).toContainText("322");
    const next = await (await post("players/me/opening/start", { stage: 1 })).json();
    expect(next.builds.gem).toMatchObject({
      maxHp: 2209, atk: 322, speed: 105.9, critRateBp: 2040,
      critDamageBp: 16475, dodgeRateBp: 295,
    });
    expect((await post("players/me/pets/gem/feed", { requestKey: randomUUID(), quantities: [1, 0, 0] })).status()).toBe(409);
    const saved = await db.query(
      'SELECT (SELECT team FROM "BattleStart" WHERE id=$1) AS prior, (SELECT quantity FROM "InventoryStack" WHERE "profileId"=$2 AND "itemCode"=$3) AS berries',
      [prior.battleId, player.id, "PET_EXP_BERRY_SMALL"],
    );
    expect(saved.rows[0].prior.builds.gem).toMatchObject({ maxHp: 1000, atk: 115 });
    expect(saved.rows[0].berries).toBe(1);
  } finally {
    if (userId) await db.query('DELETE FROM "User" WHERE id=$1', [userId]);
    await db.end();
  }
});
