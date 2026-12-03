import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { NestFactory } from "@nestjs/core";
import { ExpressAdapter, type NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/configure-app.js";
import { PrismaService } from "../src/database/prisma.service.js";
import { AuthService } from "../src/auth/auth.service.js";
import { claimCheckIn } from "../src/players/economy.js";
import { checkInStatus } from "../src/players/check-in.js";
import { preparedAdminPlayers, fixturePassword, profileId } from "./admin-player-fixtures.js";
import type { AdminPlayersResponse, AdminPlayerProfileResponse } from "@gemora/shared-types";

const url = process.env.TEST_DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith("_test")) throw new Error("A separate _test database is required.");
process.env.DATABASE_URL = url;
let app: NestExpressApplication;
let db: PrismaService;
let base: string;
let adminToken: string;
let playerToken: string;
const account = (index: number) => preparedAdminPlayers.find(fixture => fixture.index === index)!;

before(async () => {
  app = await NestFactory.create<NestExpressApplication>(AppModule, new ExpressAdapter(), { logger: false });
  configureApp(app);
  await app.listen(0, "127.0.0.1");
  base = await app.getUrl() + "/api/v1/admin/players";
  db = app.get(PrismaService);
  assert.equal(await db.user.count({ where: { id: { in: preparedAdminPlayers.map(f => f.userId) } } }), 34,
    "Run admin:prepare-players on the test database first.");
  const auth = app.get(AuthService);
  adminToken = (await auth.login({ email: account(8).email, password: fixturePassword })).token;
  playerToken = (await auth.login({ email: account(2).email, password: fixturePassword })).token;
});
after(async () => { if (app) await app.close(); });

function request(path = "", token: string | null = adminToken) {
  return fetch(base + path, { headers: token ? { Cookie: `gemora_session=${token}` } : {} });
}
async function list(query = ""): Promise<AdminPlayersResponse> {
  const response = await request("?" + query);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  return response.json();
}
async function profile(index: number): Promise<AdminPlayerProfileResponse> {
  const response = await request("/" + account(index).userId);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.account.userId, account(index).userId);
  assert.equal(JSON.stringify(result).includes("passwordHash"), false);
  return result;
}

test("both routes enforce the administrator boundary", async () => {
  for (const path of ["", "/" + account(1).userId]) {
    assert.equal((await request(path, null)).status, 401);
    assert.equal((await request(path, playerToken)).status, 403);
  }
  assert.equal((await request("/" + account(8).userId)).status, 404);
});

test("lookup handles accounts without profiles and literal Unicode names", async () => {
  for (const index of [1, 2]) {
    const byId = await list(new URLSearchParams({ q: account(index).userId }).toString());
    assert.equal(byId.items[0]?.characterState, "NEEDS_PROFILE");
    const byEmail = await list(new URLSearchParams({ q: " " + account(index).email.toUpperCase() + " " }).toString());
    assert.deepEqual(byEmail, byId);
    assert.equal(byEmail.items[0]?.maskedEmail, "q***@example.test");
  }
  const unicode = await list(new URLSearchParams({ q: "bẢo".normalize("NFD") }).toString());
  assert.deepEqual(new Set(unicode.items.map(row => row.userId)), new Set([account(3).userId, account(5).userId]));
  assert.deepEqual((await list("q=_")).items.map(row => row.userId), [account(3).userId]);
  assert.equal((await list("q=%25")).items.length, 0);
  assert.equal((await list("q=" + encodeURIComponent("' OR 1=1 --"))).items.length, 0);
});

test("filters compose and equal timestamps paginate without duplicates", async () => {
  const all = [];
  let cursor: string | null = null;
  do {
    const page = await list(cursor ? new URLSearchParams({ cursor }).toString() : "");
    all.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor);
  assert.equal(all.length, await db.user.count({ where: { role: "PLAYER" } }));
  assert.equal(new Set(all.map(row => row.userId)).size, all.length);
  assert.equal(all.some(row => row.userId === account(8).userId), false);
  const ready = await list("character=READY");
  assert.equal(ready.items.length, 5);
  const locked = await list("character=READY&status=LOCKED");
  assert.deepEqual(locked.items.map(row => row.userId), [account(4).userId]);
  assert.equal((await list("character=NEEDS_PROFILE&status=LOCKED")).items.length, 0);
  const first = await list();
  assert.equal(first.items.length, 25);
  const second = await list(new URLSearchParams({ cursor: first.nextCursor! }).toString());
  assert.equal(second.items.length, 8);
  assert.equal(second.nextCursor, null);
});

test("malformed filters, IDs and cursors fail predictably", async () => {
  for (const query of ["status=INVALID", "character=INVALID", "cursor=bad", "q=a&q=b", "extra=true", "q=" + "a".repeat(255)]) {
    assert.equal((await request("?" + query)).status, 400, query);
  }
  assert.equal((await request("/invalid-id")).status, 400);
  assert.equal((await request("/00000000-0000-4000-8000-000000000000")).status, 404);
});

test("profile ownership, uncreated characters and missing wallets", async () => {
  for (const index of [1, 2]) assert.equal((await profile(index)).character, null);
  const rich = (await profile(3)).character!;
  assert.equal(rich.profileId, profileId(3));
  assert.equal(rich.pets.length, 2);
  assert.equal(rich.equipment.length, 4);
  assert.equal(rich.equipment.find(item => item.itemCode === "FANG_CHARM")?.name, "Fang Charm");
  assert.equal(rich.pets.find(pet => pet.species === "leafwing")?.level, 4);
  assert.deepEqual(rich.wallets, [{ currencyCode: "GOLD", balance: 1500 }]);
  assert.equal(rich.gachaEggs, 300);
  const zero = (await profile(5)).character!;
  assert.deepEqual(zero.wallets, [{ currencyCode: "GOLD", balance: 0 }]);
  assert.equal(zero.gachaEggs, 0);
  const legacy = (await profile(7)).character!;
  assert.equal(legacy.pets.length, 0);
  assert.equal(legacy.equipment.length, 0);
});

test("repeated and simultaneous inspection leaves rewards and assets untouched", async () => {
  const snapshot = () => db.playerProfile.findMany({
    where: { userId: { in: preparedAdminPlayers.map(f => f.userId) } }, orderBy: { id: "asc" },
    include: {
      pets: { orderBy: { species: "asc" } }, equipment: { orderBy: { id: "asc" } },
      wallets: { orderBy: { currencyCode: "asc" } }, grants: { orderBy: { reward: "asc" } },
      dailyClaims: { orderBy: { gameDate: "asc" } }, inventory: { orderBy: { itemCode: "asc" } },
      economyTransactions: { orderBy: { id: "asc" }, include: { entries: { orderBy: { id: "asc" } } } },
    },
  });
  const initial = await snapshot();
  for (let count = 0; count < 5; count++) await profile(6);
  await Promise.all([1, 2, 3, 5, 6, 6, 7, 7].map(index => profile(index)));
  assert.deepEqual(await snapshot(), initial);
  const rollback = new Error("Preserve the pending daily fixture");
  await assert.rejects(db.$transaction(async tx => {
    const id = profileId(6);
    const pending = await checkInStatus(tx, id);
    assert.equal(pending.canClaim, true);
    const reward = await claimCheckIn(tx, id, pending.gameDate);
    assert.equal(reward.balances.GOLD, 100);
    const retry = await claimCheckIn(tx, id, pending.gameDate);
    assert.deepEqual(retry.balances, reward.balances);
    assert.deepEqual(retry.inventory, reward.inventory);
    assert.equal(retry.checkIn.claimedDays, 1);
    throw rollback;
  }), error => error === rollback);
  assert.deepEqual(await snapshot(), initial);
});
