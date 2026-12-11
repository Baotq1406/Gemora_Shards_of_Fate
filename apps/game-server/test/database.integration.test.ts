import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { NestFactory } from "@nestjs/core";
import { ExpressAdapter } from "@nestjs/platform-express";
import { ServiceUnavailableException } from "@nestjs/common";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/database/prisma.service.js";
import { checkReadiness } from "../src/health.controller.js";
import { checkInStatus, gameDate } from "../src/players/check-in.js";
import { exchange, claimMail, growPet, inventoryStacks, claimCheckIn, dismantle, dismantleBatch, enhance, summon } from "../src/players/economy.js";
import { claimWoodsRewards, recordWoodsVictory } from "../src/players/campaign-rewards.js";
import { lockProfile } from "../src/players/roster.js";
import { equipmentCatalog } from "@gemora/game-core";
import { shrineVersion, shrineEquipment, starterGear, salvageYield, stoneCode, type DismantleSelection } from "@gemora/game-core/economy";
import { grantStarterGear, equipment, equippedTeam } from "../src/players/equipment.js";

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

test("Prisma loads related records without overlapping queries on a transaction connection", async () => {
  const warnings: string[] = [];
  const onWarning = (warning: Error) => {
    if (warning.message.includes("Calling client.query() when the client is already executing a query")) {
      warnings.push(warning.message);
    }
  };
  process.on("warning", onWarning);
  try {
    await assert.rejects(prisma.$transaction(async tx => {
      const { profile } = await tx.user.create({ data: fixture(), include: { profile: true } });
      const player = await tx.playerProfile.findUniqueOrThrow({
        where: { id: profile!.id },
        include: { pets: true, equipment: true, wallets: true, inventory: true },
      });
      assert.equal(player.id, profile!.id);
      throw rollback;
    }), (error: unknown) => error === rollback);
    await setImmediate(); // Node emits process warnings asynchronously.
    assert.deepEqual(warnings, []);
  } finally {
    process.off("warning", onWarning);
  }
});

test("seeded equipment matches the shared catalog and team snapshots only activate complete sets", async () => {
  const definitions = await prisma.equipmentDefinition.findMany({
    where: { setCode: { not: null } },
    include: { set: true, item: true },
  });
  const newGear = equipmentCatalog.filter((gear) => gear.set);
  assert.equal(definitions.length, newGear.length);
  for (const gear of newGear) {
    const stored = definitions.find((definition) => definition.itemCode === gear.code)!;
    assert.equal(stored.item.name, gear.name);
    assert.equal(stored.pieceType, gear.piece);
    assert.equal(stored.set?.code, gear.set?.code);
    assert.equal(stored.set?.stars, gear.stars);
    assert.equal(stored.set?.effectKey, gear.set?.effect ?? null);
    for (const key of Object.keys(gear.bonus) as (keyof typeof gear.bonus)[]) {
      assert.equal(stored[key], gear.bonus[key], gear.code + " " + key);
    }
  }
  await assert.rejects(prisma.$transaction(async (tx) => {
    const { profile } = await tx.user.create({ data: fixture(), include: { profile: true } });
    const profileId = profile!.id;
    await tx.ownedPet.create({ data: { profileId, species: "gem", slot: 1 } });
    const items = newGear.filter((gear) => gear.set?.code === "SUNFORGE_SOVEREIGN");
    await tx.ownedEquipment.createMany({ data: items.map((gear, i) => ({
      profileId, itemCode: gear.code, equippedSpecies: "gem", equipSlot: i + 1, level: 3,
    })) });
    const original = await equippedTeam(tx, profileId);
    assert.equal(original.builds.gem?.equipmentSet, "SUNFORGE_SOVEREIGN");
    const gear = await equipment(tx, profileId);
    assert.ok(gear.every(({ bonus }) => Object.values(bonus).every(Number.isInteger)));
    await tx.ownedEquipment.updateMany({
      where: { profileId, equipSlot: 3 },
      data: { equippedSpecies: null, equipSlot: null },
    });
    assert.equal((await equippedTeam(tx, profileId)).builds.gem?.equipmentSet, undefined);
    assert.equal(original.builds.gem?.equipmentSet, "SUNFORGE_SOVEREIGN");
    throw rollback;
  }), (error: unknown) => error === rollback);
});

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
  await assert.rejects(checkReadiness(failed as unknown as PrismaService), (error: unknown) => {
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
    await tx.ownedEquipment.createMany({data: Array.from({length:60}, () => ({profileId, itemCode}))});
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
    assert.equal(await tx.ownedEquipment.count({where:{profileId}}),59);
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
        const rolls = [99, 0, 60];
        const drop = await prisma.$transaction(async tx => {
          await lockProfile(tx, profileId);
          return recordWoodsVictory(tx, profileId, randomUUID(), 9, 3, false, () => rolls.shift()!);
        });
        assert.deepEqual(drop.prizes.at(-1), { kind: "scale", quantity: 1, chest: "forest" });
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

test("full Items bag defers campaign eggs and claims their exact amounts once", async () => {
  const user = await prisma.user.create({ data: fixture(), include: { profile: true } });
  const profileId = user.profile!.id;
  const codes = Array.from({ length: 30 }, (_, i) => `T${user.id.slice(0, 8)}${i}`.toUpperCase());
  try {
    await prisma.itemDefinition.createMany({ data: codes.map(code => ({ code, name: code })) });
    await prisma.inventoryStack.createMany({ data: codes.map(itemCode => ({ profileId, itemCode, quantity: 1 })) });
    const win = (stars: 1 | 2 | 3) => prisma.$transaction(async tx => {
      await lockProfile(tx, profileId);
      return recordWoodsVictory(tx, profileId, randomUUID(), 2, stars, false, () => 99);
    });
    const victories = await Promise.all([win(3), win(1)]);
    assert.equal(victories.filter(result => result.firstReward).length, 1);
    assert.equal(victories.flatMap(result => result.prizes).filter(prize => prize.kind === 'egg')
      .reduce((eggs, prize) => eggs + prize.quantity, 0), 9);
    assert.equal((await prisma.playerWallet.findFirstOrThrow({ where: { profileId } })).balance, 38);
    const claim = () => prisma.$transaction(async tx => {
      await lockProfile(tx, profileId);
      return claimWoodsRewards(tx, profileId);
    });
    assert.equal(await claim(), 0);
    await prisma.inventoryStack.deleteMany({ where: { profileId, itemCode: codes[0] } });
    const claims = await Promise.all([claim(), claim()]);
    assert.deepEqual(claims.sort(), [0, 9]);
    assert.equal((await prisma.inventoryStack.findFirstOrThrow({
      where: { profileId, itemCode: 'RAINBOW_GACHA_EGG' },
    })).quantity, 9);
    assert.equal(await prisma.campaignRewardReceipt.count({ where: { profileId, pending: { isEmpty: false } } }), 0);
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.itemDefinition.deleteMany({ where: { code: { in: codes } } });
  }
});

test("ticket summons share pity, preserve eggs and replay the same batch", async () => {
  await assert.rejects(prisma.$transaction(async tx => {
    const { profile } = await tx.user.create({ data: fixture(), include: { profile: true } });
    const profileId = profile!.id;
    const ticket = 'PRISM_SUMMON_TICKET';
    const egg = 'RAINBOW_GACHA_EGG';
    await tx.inventoryStack.createMany({ data: [
      { profileId, itemCode: ticket, quantity: 10 }, { profileId, itemCode: egg, quantity: 10 },
    ] });
    const key = randomUUID();
    const batch = await summon(tx, profileId, key, 10, 'tickets');
    assert.equal(batch.pulls.length, 10);
    assert.equal((await summon(tx, profileId, key, 10, 'tickets')).id, batch.id);
    await assert.rejects(summon(tx, profileId, key, 10, 'eggs'), /another selection/);
    assert.equal((await tx.inventoryStack.findFirstOrThrow({ where: { profileId, itemCode: egg } })).quantity, 10);
    const pity = await tx.playerBannerState.findFirstOrThrow({ where: { profileId } });
    const paid = await summon(tx, profileId, randomUUID(), 1);
    const nextPity = await tx.playerBannerState.findFirstOrThrow({ where: { profileId } });
    assert.equal(nextPity.pullsSince4Plus, paid.pulls[0]!.stars >= 4 ? 0 : pity.pullsSince4Plus + 1);
    assert.equal((await tx.inventoryStack.findFirstOrThrow({ where: { profileId, itemCode: ticket } })).quantity, 0);
    throw rollback;
  }), (error: unknown) => error === rollback);
});

test("pet feeding retries once, competing requests cannot spend the last berry twice, ascension consumes the matching crystal", async () => {
  const user=await prisma.user.create({data:fixture(),include:{profile:true}});
  const profileId=user.profile!.id;
  try {
    await prisma.ownedPet.create({data:{profileId,species:"gem"}});
    await prisma.inventoryStack.create({data:{profileId,itemCode:"PET_EXP_BERRY_SMALL",quantity:1}});
    const key=randomUUID();
    const feed=()=>prisma.$transaction(tx=>growPet(tx,profileId,"gem",key,[1,0,0]));
    const receipts=await Promise.all([feed(),feed()]);
    assert.equal(receipts[0].id,receipts[1].id);
    let pet=await prisma.ownedPet.findUniqueOrThrow({where:{profileId_species:{profileId,species:"gem"}}});
    assert.equal(pet.level,2);
    await assert.rejects(prisma.$transaction(tx=>growPet(tx,profileId,"gem",randomUUID(),[1,0,0])),/Not enough items/);
    await prisma.inventoryStack.update({where:{profileId_itemCode:{profileId,itemCode:"PET_EXP_BERRY_SMALL"}},data:{quantity:1}});
    const results=await Promise.allSettled([1,2].map(()=>prisma.$transaction(tx=>growPet(tx,profileId,"gem",randomUUID(),[1,0,0]))));
    assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
    await prisma.ownedPet.update({where:{profileId_species:{profileId,species:"gem"}},data:{level:30,exp:100}});
    await assert.rejects(prisma.$transaction(tx=>growPet(tx,profileId,"gem",randomUUID(),30)),/Not enough items/);
    await prisma.inventoryStack.create({data:{profileId,itemCode:"PET_CAP_CRYSTAL_30",quantity:1}});
    const ascendKey=randomUUID();
    for(let i=0;i<2;i++) await prisma.$transaction(tx=>growPet(tx,profileId,"gem",ascendKey,30));
    pet=await prisma.ownedPet.findUniqueOrThrow({where:{profileId_species:{profileId,species:"gem"}}});
    assert.equal(pet.levelCap,40);
    assert.equal(pet.exp,100);
  } finally {await prisma.user.delete({where:{id:user.id}});}
});

test("Forge dismantles 60 mixed copies atomically, with an order-independent receipt and no partial batch", async () => {
  const user = await prisma.user.create({ data: fixture(), include: { profile: true } });
  const profileId = user.profile!.id;
  const purple = equipmentCatalog.find(gear => gear.stars === 4)!.code;
  const gold = equipmentCatalog.find(gear => gear.stars === 5)!.code;
  const keys = Array.from({ length: 60 }, () => randomUUID());
  const copies = keys.map((id, i) => ({ id, profileId,
    itemCode: i < 58 ? "WIND_FEATHER" : i === 58 ? purple : gold,
    level: i === 59 ? 2 : 0,
  }));
  const selection = copies.map(({ id, level }) => ({ itemId: id, expectedLevel: level }));
  const key = randomUUID();
  const run = (items: DismantleSelection[], requestKey = key) =>
    prisma.$transaction(tx => dismantleBatch(tx, profileId, requestKey, items));
  try {
    await prisma.ownedEquipment.createMany({ data: copies });
    await assert.rejects(run([]), /different equipment copies/);
    await assert.rejects(run([selection[0], selection[0]]), /different equipment copies/);
    await assert.rejects(run([selection[0], { itemId: randomUUID(), expectedLevel: 0 }]), /Equipment changed/);
    await prisma.ownedPet.create({ data: { profileId, species: "gem", slot: 1 } });
    await prisma.ownedEquipment.update({ where: { id: keys[1] }, data: { equippedSpecies: "gem", equipSlot: 1 } });
    await assert.rejects(run(selection), /Equipment changed/);
    await prisma.ownedEquipment.update({ where: { id: keys[1] }, data: { equippedSpecies: null, equipSlot: null } });
    await assert.rejects(run([{ ...selection[59], expectedLevel: 1 }, selection[0]]), /Equipment changed/);
    assert.equal(await prisma.ownedEquipment.count({ where: { profileId } }), 60);
    assert.equal(await prisma.economyTransaction.count({ where: { profileId } }), 0);
    assert.equal(await prisma.inventoryStack.count({ where: { profileId } }), 0);
    const receipt = await run(selection);
    assert.deepEqual(await run(selection.toReversed()), receipt);
    await assert.rejects(run(selection.slice(1)), /used for another selection/);
    const stones = copies.reduce((total, copy) => total + salvageYield(copy.itemCode), 0);
    assert.deepEqual(Object.fromEntries(receipt.entries.map(entry => [entry.itemCode, entry.delta])), {
      WIND_FEATHER: -58, [purple]: -1, [gold]: -1, [stoneCode]: stones,
    });
    assert.equal(await prisma.ownedEquipment.count({ where: { profileId } }), 0);
    assert.equal((await prisma.inventoryStack.findFirstOrThrow({ where: { profileId } })).quantity, stones);
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
  }
});

test("overlapping Forge batches and single dismantles compete for each copy only once", async () => {
  const user = await prisma.user.create({ data: fixture(), include: { profile: true } });
  const profileId = user.profile!.id;
  const [first, shared, last] = Array.from({ length: 3 }, () => ({ itemId: randomUUID(), expectedLevel: 0 }));
  const run = (items: DismantleSelection[]) =>
    prisma.$transaction(tx => dismantleBatch(tx, profileId, randomUUID(), items));
  try {
    await prisma.ownedEquipment.createMany({
      data: [first, shared, last].map(({ itemId }) => ({ id: itemId, profileId, itemCode: "WIND_FEATHER" })),
    });
    const outcomes = await Promise.allSettled([
      run([first, shared]),
      run([shared, last]),
      prisma.$transaction(tx => dismantle(tx, profileId, shared.itemId)),
    ]);
    assert.equal(outcomes.filter(result => result.status === "fulfilled").length, 1);
    const balance = await prisma.inventoryStack.findFirstOrThrow({ where: { profileId } });
    assert.equal(await prisma.ownedEquipment.count({ where: { profileId } }), 3 - balance.quantity);
    assert.equal(await prisma.economyTransaction.count({ where: { profileId } }), 1);
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
  }
});

test("two mailed equipment grants compete for the last slot and a full item bag rolls back new rewards", async () => {
 const user=await prisma.user.create({data:fixture(),include:{profile:true}});
 const profileId=user.profile!.id;
 const codes=Array.from({length:30},(_,i)=>"TEST_INV_"+randomUUID().slice(0,8)+"_"+i);
 try {
  await prisma.ownedEquipment.createMany({data:Array.from({length:59},()=>({profileId,itemCode:"FANG_CHARM"}))});
  const mails=await Promise.all(Array.from({length:2},()=>prisma.playerMail.create({data:{profileId,subject:"test",sourceKey:randomUUID(),attachments:{create:{position:1,itemCode:"FANG_CHARM",quantity:1}}}})));
  const outcomes=await Promise.allSettled(mails.map(m=>prisma.$transaction(tx=>claimMail(tx,profileId,m.id))));
  assert.equal(await prisma.ownedEquipment.count({where:{profileId,itemCode:"FROSTFIN_CREST"}}),1);
  assert.equal(outcomes.filter(r=>r.status==="fulfilled").length,1);
  assert.equal(await prisma.ownedEquipment.count({where:{profileId}}),60);
  await prisma.itemDefinition.createMany({data:codes.map(code=>({code,name:code}))});
  await prisma.inventoryStack.createMany({data:codes.map(itemCode=>({profileId,itemCode,quantity:1}))});
  const gift=await prisma.playerMail.create({data:{profileId,subject:"rollback",sourceKey:randomUUID(),attachments:{create:[{position:1,currencyCode:"GOLD",quantity:5},{position:2,itemCode:"UPGRADE_STONE",quantity:1}]}}});
  await assert.rejects(prisma.$transaction(tx=>claimMail(tx,profileId,gift.id)),/Items bag is full/);
  assert.equal(await prisma.playerWallet.count({where:{profileId}}),0);
  const copy=await prisma.ownedEquipment.findFirstOrThrow({where:{profileId}});
  await assert.rejects(prisma.$transaction(tx=>dismantle(tx,profileId,copy.id)),/Items bag is full/);
  const key = randomUUID();
  const batch = () => prisma.$transaction(tx=>dismantleBatch(tx,profileId,key,[{itemId:copy.id,expectedLevel:0}]));
  await assert.rejects(batch(), /Items bag is full/);
  assert.equal(await prisma.ownedEquipment.count({where:{profileId}}),60);
  const same=await prisma.playerMail.create({data:{profileId,subject:"existing",sourceKey:randomUUID(),attachments:{create:{position:1,itemCode:codes[0],quantity:2}}}});
  await prisma.$transaction(tx=>claimMail(tx,profileId,same.id));
  assert.equal((await prisma.$transaction(tx=>inventoryStacks(tx,profileId))).length,30);
  await prisma.inventoryStack.delete({where:{profileId_itemCode:{profileId,itemCode:codes[29]}}});
  await prisma.inventoryStack.create({data:{profileId,itemCode:stoneCode,quantity:2}});
  await batch();
  assert.equal((await prisma.$transaction(tx=>inventoryStacks(tx,profileId))).length,30);
  assert.equal((await prisma.inventoryStack.findUniqueOrThrow({where:{profileId_itemCode:{profileId,itemCode:stoneCode}}})).quantity,2 + salvageYield(copy.itemCode));
 } finally {
  await prisma.user.delete({where:{id:user.id}});
  await prisma.itemDefinition.deleteMany({where:{code:{in:codes}}});
 }
});

test("x10 at 51/60 gear and a duplicate needing a new Seal stack roll back the whole draw", async () => {
  const user = await prisma.user.create({ data: fixture(), include: { profile: true } });
  const profileId = user.profile!.id;
  const codes = Array.from({ length: 29 }, () => "T_" + randomUUID().slice(0, 12));
  const eggCode = "RAINBOW_GACHA_EGG";
  const where = { profileId_bannerPool: { profileId, bannerPool: "prism-shrine" } };
  const key = randomUUID();
  const draw = () => prisma.$transaction(tx => summon(tx, profileId, key, 10));
  try {
    await prisma.itemDefinition.createMany({ data: codes.map(code => ({ code, name: code })) });
    await prisma.inventoryStack.createMany({ data: [
      ...codes.map(itemCode => ({ profileId, itemCode, quantity: 1 })),
      { profileId, itemCode: eggCode, quantity: 110 },
    ] });
    await prisma.ownedEquipment.createMany({ data: Array.from({ length: 51 }, () => ({profileId, itemCode: "VITAL_SEED"})) });
    await prisma.ownedPet.createMany({ data: ["auralis", "noctyra"].map(species => ({ profileId, species })) });
    const pity = await prisma.playerBannerState.create({ data: { ...where.profileId_bannerPool, pullsSince4Plus: 8, pullsSince5: 78 } });
    await assert.rejects(draw(), /10 free slots/);
    const copy = await prisma.ownedEquipment.findFirstOrThrow({ where: { profileId } });
    await prisma.ownedEquipment.delete({where: { id: copy.id }});
    // The second pull is a guaranteed duplicate at the latest. Egg debit leaves
    // a non-empty stack, so granting the first Seal needs a 31st item slot.
    await assert.rejects(draw(), /Items bag is full/);
    assert.equal(await prisma.economyTransaction.count({ where: { profileId, kind: "SUMMON" } }), 0);
    assert.deepEqual(await prisma.playerBannerState.findUnique({ where }), pity);
    assert.equal(await prisma.ownedEquipment.count({where: { profileId }}), 50);
    assert.equal(await prisma.ownedPet.count({where: { profileId }}), 2);
    const eggs = await prisma.inventoryStack.findFirstOrThrow({ where: { profileId, itemCode: eggCode } });
    assert.equal(eggs.quantity, 110);
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.itemDefinition.deleteMany({ where: { code: { in: codes } } });
  }
});

test("Shrine v6 preserves prior receipts and shares its gear with starter grants and exchange", async () => {
  await assert.rejects(prisma.$transaction(async tx => {
    const { profile } = await tx.user.create({ data: fixture(), include: { profile: true } });
    const profileId = profile!.id;
    const oldKey = randomUUID();
    await tx.economyTransaction.create({data: {
      profileId, requestKey: oldKey, kind: "SUMMON", argument: "1",
      pulls: {create: {position: 1, bannerVersion: "prism-shrine-v5", itemCode: "PRISM_RELIC", stars: 5, duplicate: false, shardsGranted: 0}},
    }});
    await tx.inventoryStack.createMany({data: [
      {profileId, itemCode: "MEMORY_SHARD", quantity: 150},
      {profileId, itemCode: "PRISM_SUMMON_TICKET", quantity: 10},
    ]});
    await grantStarterGear(tx, profileId);
    await grantStarterGear(tx, profileId);
    assert.deepEqual((await equipment(tx, profileId)).map(g => g.itemCode).sort(), [...starterGear].sort());
    const prior = await summon(tx, profileId, oldKey, 1, "eggs", "prism-shrine-v5");
    assert.equal(prior.pulls[0].itemCode, "PRISM_RELIC");
    const bought = await exchange(tx, profileId, randomUUID(), "SUNFORGE_SOVEREIGN_COLLAR", 1);
    assert.ok(bought.entries.some(e => e.itemCode === "MEMORY_SHARD" && e.delta === -150));
    assert.ok(bought.entries.some(e => e.itemCode === "SUNFORGE_SOVEREIGN_COLLAR" && e.delta === 1));
    const drawKey = randomUUID();
    const batch = await summon(tx, profileId, drawKey, 10, "tickets", shrineVersion);
    assert.equal(batch.pulls.length, 10);
    for (const pull of batch.pulls) {
      assert.equal(pull.bannerVersion, "prism-shrine-v6");
      if (pull.itemCode) assert.ok(shrineEquipment[pull.stars as 3 | 4 | 5].includes(pull.itemCode));
    }
    assert.deepEqual(await summon(tx, profileId, drawKey, 10, "tickets", shrineVersion), batch);
    await assert.rejects(summon(tx, profileId, randomUUID(), 1, "eggs", "prism-shrine-v5"), /Shrine has changed/);
    throw rollback;
  }, {timeout: 15000}), (error: unknown) => error === rollback);
});
