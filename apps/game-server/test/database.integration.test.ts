import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { NestFactory } from "@nestjs/core";
import { ExpressAdapter } from "@nestjs/platform-express";
import { ServiceUnavailableException } from "@nestjs/common";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/database/prisma.service.js";
import { HealthController } from "../src/health.controller.js";
import { checkInStatus, gameDate } from "../src/players/check-in.js";
import { claimCheckIn, dismantle, enhance, grantVictoryScale, summon } from "../src/players/economy.js";

test("check-in rolls over at midnight in Vietnam", () => {
  assert.equal(gameDate(new Date("2026-11-26T16:59:59.999Z")).toISOString().slice(0,10), "2026-11-26");
  assert.equal(gameDate(new Date("2026-11-26T17:00:00Z")).toISOString().slice(0,10), "2026-11-27");
});

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl || !new URL(testUrl).pathname.endsWith("_test")) {
  throw new Error("TEST_DATABASE_URL phải trỏ đến database riêng có tên kết thúc bằng _test.");
}
process.env.DATABASE_URL = testUrl;
const prisma = new PrismaService();
after(async () => { await prisma.$disconnect(); });

const rollback = new Error("rollback test transaction");
function fixture() {
  return {
    normalizedEmail: `${randomUUID()}@example.test`,
    passwordHash: "test-only-not-a-valid-password-hash",
    profile: { create: { displayName: "Database Test" } },
  };
}

test("seven consecutive claims credit 90 eggs and 900 gold, then a gap resets the next claim", async (t) => {
  const first = Date.parse("2026-12-01T16:59:59.500Z");
  t.mock.timers.enable({ apis: ["Date"], now: first });
  await assert.rejects(prisma.$transaction(async tx => {
    const { profile } = await tx.user.create({ data: fixture(), include: { profile: true } });
    const id = profile!.id;
    for (let day = 1; day <= 7; day++) {
      const now = day === 1 ? first : first + 500 + (day - 2) * 86_400_000;
      t.mock.timers.setTime(now);
      const before = await checkInStatus(tx, id);
      assert.equal(before.claimedDays, day - 1);
      assert.equal(before.canClaim, true);
      const result = await claimCheckIn(tx, id, before.gameDate);
      assert.equal(result.checkIn.claimedDays, day);
      assert.equal(result.checkIn.canClaim, false);
      assert.equal(result.balances.GOLD, day === 7 ? 900 : day * 100);
      assert.equal(result.inventory[0]?.quantity, day === 7 ? 90 : day * 10);
    }
    const last = await checkInStatus(tx, id);
    t.mock.timers.setTime(Date.parse(last.nextResetAt));
    const next = await checkInStatus(tx, id);
    assert.equal(next.claimedDays, 0);
    assert.equal(next.canClaim, true);
    await assert.rejects(claimCheckIn(tx, id, last.gameDate), /day has changed/);
    await claimCheckIn(tx, id, next.gameDate);
    t.mock.timers.setTime(Date.parse(next.nextResetAt) + 86_400_000);
    const afterGap = await checkInStatus(tx, id);
    assert.equal(afterGap.claimedDays, 0);
    assert.equal((await claimCheckIn(tx, id, afterGap.gameDate)).balances.GOLD, 1100);
    throw rollback;
  }, { timeout: 15000 }), (error: unknown) => error === rollback);
});

test("create account/profile/session, defaults and cascading ownership", async () => {
  await assert.rejects(prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: fixture(), include: { profile: true } });
    assert.equal(user.role, "PLAYER");
    assert.equal(user.status, "ACTIVE");
    assert.equal(user.profile?.userId, user.id);
    const session = await tx.authSession.create({ data: {
      userId: user.id, tokenHash: randomUUID(), expiresAt: new Date(Date.now() + 60000),
    } });
    assert.equal(session.revokedAt, null);
    await tx.user.delete({ where: { id: user.id } });
    assert.equal(await tx.playerProfile.count({ where: { userId: user.id } }), 0);
    assert.equal(await tx.authSession.count({ where: { userId: user.id } }), 0);
    throw rollback;
  }), (error: unknown) => error === rollback);
});

test("duplicate email is rejected and the entire transaction rolls back", async () => {
  const data = fixture();
  await assert.rejects(prisma.$transaction(async (tx) => {
    await tx.user.create({ data });
    await tx.user.create({ data: { ...data, profile: undefined } });
  }), { code: "P2002" });
  assert.equal(await prisma.user.count({ where: { normalizedEmail: data.normalizedEmail } }), 0);
});

test("one profile per account", async () => {
  await assert.rejects(prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: fixture() });
    await tx.playerProfile.create({ data: { userId: user.id, displayName: "Duplicate" } });
  }), { code: "P2002" });
});

test("session cannot reference a nonexistent user", async () => {
  await assert.rejects(prisma.$transaction(async (tx) => {
    await tx.authSession.create({ data: {
      userId: randomUUID(), tokenHash: randomUUID(), expiresAt: new Date(),
    } });
    throw rollback;
  }), { code: "P2003" });
});

test("session tokens cannot be duplicated", async () => {
  await assert.rejects(prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: fixture() });
    const data = { userId: user.id, tokenHash: randomUUID(), expiresAt: new Date() };
    await tx.authSession.create({ data });
    await tx.authSession.create({ data });
  }), { code: "P2002" });
});

test("HTTP liveness/readiness endpoints and unknown route", async () => {
  const app = await NestFactory.create(AppModule, new ExpressAdapter(), { logger: false, abortOnError: false });
  app.setGlobalPrefix("api/v1");
  try {
    await app.listen(0, "127.0.0.1");
    const origin = await app.getUrl();
    const live = await fetch(`${origin}/api/v1/health`);
    assert.equal(live.status, 200);
    assert.deepEqual(await live.json(), { status: "ok" });
    const ready = await fetch(`${origin}/api/v1/health/ready`);
    assert.equal(ready.status, 200);
    assert.deepEqual(await ready.json(), { status: "ok", database: "ready" });
    assert.equal((await fetch(`${origin}/api/v1/auth/login`)).status, 404);
  } finally {
    await app.close();
  }
});

test("Google-only account has no password; identity follows cascading deletion", async () => {
  await assert.rejects(prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: {
      ...fixture(), passwordHash: null,
      identities: { create: { provider: "GOOGLE", providerSubject: randomUUID() } },
    }, include: { identities: true } });
    assert.equal(user.passwordHash, null);
    assert.equal(user.identities.length, 1);
    assert.equal(user.identities[0]?.userId, user.id);
    await tx.user.delete({ where: { id: user.id } });
    assert.equal(await tx.authIdentity.count({ where: { userId: user.id } }), 0);
    throw rollback;
  }), (error: unknown) => error === rollback);
});

test("linking Google preserves local password, profile and session", async () => {
  await assert.rejects(prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: fixture(), include: { profile: true } });
    const session = await tx.authSession.create({ data: {
      userId: user.id, tokenHash: randomUUID(), expiresAt: new Date(Date.now() + 60000),
    } });
    await tx.authIdentity.create({ data: { userId: user.id, provider: "GOOGLE", providerSubject: randomUUID() } });
    const linked = await tx.user.findUniqueOrThrow({ where: { id: user.id }, include: { profile: true, sessions: true } });
    assert.equal(linked.passwordHash, user.passwordHash);
    assert.equal(linked.profile?.id, user.profile?.id);
    assert.equal(linked.sessions[0]?.id, session.id);
    throw rollback;
  }), (error: unknown) => error === rollback);
});

test("one Google identity cannot belong to two accounts; failed link rolls back", async () => {
  const email = fixture().normalizedEmail;
  await assert.rejects(prisma.$transaction(async (tx) => {
    const first = await tx.user.create({ data: { ...fixture(), normalizedEmail: email } });
    const second = await tx.user.create({ data: fixture() });
    const identity = { provider: "GOOGLE" as const, providerSubject: randomUUID() };
    await tx.authIdentity.create({ data: { ...identity, userId: first.id } });
    await tx.authIdentity.create({ data: { ...identity, userId: second.id } });
  }), { code: "P2002" });
  assert.equal(await prisma.user.count({ where: { normalizedEmail: email } }), 0);
});

test("an account can only link one Google identity", async () => {
  await assert.rejects(prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: fixture() });
    await tx.authIdentity.create({ data: { userId: user.id, provider: "GOOGLE", providerSubject: randomUUID() } });
    await tx.authIdentity.create({ data: { userId: user.id, provider: "GOOGLE", providerSubject: randomUUID() } });
  }), { code: "P2002" });
});

test("identity cannot reference a nonexistent user", async () => {
  await assert.rejects(prisma.$transaction(async (tx) => {
    await tx.authIdentity.create({ data: { userId: randomUUID(), provider: "GOOGLE", providerSubject: randomUUID() } });
    throw rollback;
  }), { code: "P2003" });
});

test("readiness failure returns 503 without leaking driver details", async () => {
  const failed = { $queryRaw: async () => { throw new Error("secret-connection-string"); } };
  const controller = new HealthController(failed as unknown as PrismaService);
  await assert.rejects(controller.ready(), (error: unknown) => {
    assert.ok(error instanceof ServiceUnavailableException);
    assert.equal(error.getStatus(), 503);
    assert.ok(!error.message.includes("secret-connection-string"));
    return true;
  });
});

test("a full equipment bag rejects summons before charging, and a dismantle replay grants stones once", async () => {
  await assert.rejects(prisma.$transaction(async tx => {
    const {profile} = await tx.user.create({data: fixture(), include: {profile:true}});
    const profileId = profile!.id;
    const itemCode = "WIND_FEATHER";
    await tx.ownedEquipment.createMany({data: Array.from({length:30}, () => ({profileId, itemCode}))});
    const eggCode = "RAINBOW_GACHA_EGG";
    await tx.inventoryStack.create({data: {profileId,itemCode:eggCode,quantity:100}});
    await assert.rejects(summon(tx, profileId, randomUUID(), 1), /Dismantle equipment/);
    const eggs = await tx.inventoryStack.findUniqueOrThrow({where:{profileId_itemCode:{profileId,itemCode:eggCode}}});
    assert.equal(eggs.quantity,100);
    assert.equal(await tx.playerBannerState.count({where:{profileId}}),0);
    const copy = await tx.ownedEquipment.findFirstOrThrow({where:{profileId}});
    const first = await dismantle(tx,profileId,copy.id);
    const replay = await dismantle(tx,profileId,copy.id);
    assert.equal(replay.id,first.id);
    assert.equal(await tx.ownedEquipment.count({where:{profileId}}),29);
    assert.equal((await tx.inventoryStack.findFirstOrThrow({where:{profileId,itemCode:"UPGRADE_STONE"}})).quantity,1);
    await assert.rejects(summon(tx, profileId, randomUUID(), 10), /10 free slots/);
    throw rollback;
  }), (error:unknown) => error === rollback);
});

test("enhancement consumes 45 stones and three PvE scales across nine levels, independently per copy", async () => {
  const created = await prisma.user.create({ data: fixture(), include: {profile:true} });
  const profileId = created.profile!.id;
  try {
    const gear = {profileId, itemCode:"FANG_CHARM"};
    const copy = await prisma.ownedEquipment.create({data:gear});
    const other = await prisma.ownedEquipment.create({data:gear});
    const stack = (itemCode:string) => ({profileId_itemCode:{profileId,itemCode}});
    await prisma.inventoryStack.create({data:{profileId,itemCode:"UPGRADE_STONE",quantity:45}});
    for (let level=0; level<9; level++) {
      const upgrade = () => prisma.$transaction(tx => enhance(tx,profileId,copy.id,level));
      if ([2,5,8].includes(level)) {
        const before = await prisma.inventoryStack.findUniqueOrThrow({where:stack("UPGRADE_STONE")});
        await assert.rejects(upgrade(),/Not enough items/);
        assert.equal((await prisma.inventoryStack.findUniqueOrThrow({where:stack("UPGRADE_STONE")})).quantity,before.quantity);
        const ticket = randomUUID();
        const drop = () => prisma.$transaction(tx => grantVictoryScale(tx,profileId,ticket,1));
        const [a,b] = await Promise.all([drop(),drop()]);
        assert.equal(a.id,b.id);
      }
      const [a,b] = await Promise.all([upgrade(),upgrade()]);
      assert.equal(a.id,b.id);
    }
    assert.equal((await prisma.ownedEquipment.findUniqueOrThrow({where:{id:copy.id}})).level,9);
    assert.equal((await prisma.ownedEquipment.findUniqueOrThrow({where:{id:other.id}})).level,0);
    for (const code of ["UPGRADE_STONE","WILD_DRAKE_SCALE"])
      assert.equal((await prisma.inventoryStack.findUniqueOrThrow({where:stack(code)})).quantity,0);
    await assert.rejects(prisma.$transaction(tx => enhance(tx,profileId,copy.id,9)),/reached \+9/);
  } finally { await prisma.user.delete({where:{id:created.id}}); }
});
