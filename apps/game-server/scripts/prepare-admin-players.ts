import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { hashPassword } from "../src/auth/password-hash.js";
import { PrismaService } from "../src/database/prisma.service.js";
import { preparedAdminPlayers as adminPlayerFixtures, fixturePassword, profileId } from "../test/admin-player-fixtures.js";
import { grantStarterGear } from "../src/players/equipment.js";

const createdAt = new Date("2026-11-01T00:00:00.000Z");

async function main() {
  // Never fall back to the normal game DATABASE_URL loaded from .env.
  const testUrl = process.env.TEST_DATABASE_URL;
  if (!testUrl || !new URL(testUrl).pathname.endsWith("_test")) {
    throw new Error("Set TEST_DATABASE_URL to a separate database ending in _test.");
  }
  const [mode = "--seed", path, ...extra] = process.argv.slice(2);
  if (!["--seed", "--snapshot", "--verify"].includes(mode) ||
      (mode === "--seed" ? !!path : !path) || extra.length) {
    throw new Error("Use --seed, --snapshot <file>, or --verify <file>.");
  }
  process.env.DATABASE_URL = testUrl;
  const db = new PrismaService();
  try {
    if (mode === "--seed") {
      const passwordHash = await hashPassword(fixturePassword);
      const inserted = await db.$transaction(async tx => {
        // Serializes two preparation runs. Existing accounts are preserved so a
        // rerun cannot hide a reward regression or undo a manual test action.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(61130001)`;
        let count = 0;
        for (const fixture of adminPlayerFixtures) {
          const existing = await tx.user.findUnique({ where: { id: fixture.userId } });
          if (existing) {
            assert.equal(existing.normalizedEmail, fixture.email, "Reserved fixture ID collision.");
            assert.equal(existing.role, fixture.role, "Reserved fixture role changed.");
            continue;
          }
          await tx.user.create({ data: {
            id: fixture.userId, normalizedEmail: fixture.email, passwordHash,
            role: fixture.role, status: fixture.status, createdAt,
          } });
          count++;
          if (fixture.state === "absent") continue;
          const id = profileId(fixture.index);
          const name = "name" in fixture ? fixture.name : undefined;
          const [normalized] = name
            ? await tx.$queryRaw<{ key: string }[]>`SELECT lower(normalize(${name}, NFC) COLLATE "pg_catalog"."pg_c_utf8") AS key`
            : [];
          await tx.playerProfile.create({ data: {
            id, userId: fixture.userId, displayName: "QA registration",
            playerName: name,
            normalizedPlayerName: normalized?.key,
            avatarKey: name ? "crystal-dragon" : undefined,
            onboardingCompletedAt: name ? createdAt : undefined,
            openingCleared: fixture.state === "rich" ? 1 : 0,
          } });
          if (fixture.state === "incomplete" || fixture.state === "legacy") continue;
          await tx.ownedPet.create({ data: { profileId: id, species: "gem", level: 1, slot: 1 } });
          await tx.playerGrant.create({ data: { profileId: id, reward: "starter-gem" } });
          if (fixture.state === "zero") {
            await tx.playerWallet.create({ data: { profileId: id, currencyCode: "GOLD", balance: 0 } });
            continue;
          }
          // Use the real equipment definitions installed by migrations.
          await grantStarterGear(tx, id);
          if (fixture.state === "rich") {
            await tx.ownedPet.create({ data: { profileId: id, species: "leafwing", level: 4, slot: 2 } });
            await tx.playerGrant.create({ data: { profileId: id, reward: "woods-leafwing" } });
            const gear = await tx.ownedEquipment.findFirstOrThrow({ where: { profileId: id, itemCode: "FANG_CHARM" } });
            await tx.ownedEquipment.update({ where: { id: gear.id }, data: { equippedSpecies: "gem", equipSlot: 1 } });
            await tx.playerWallet.create({ data: { profileId: id, currencyCode: "GOLD", balance: 1500 } });
            await tx.inventoryStack.create({ data: { profileId: id, itemCode: "RAINBOW_GACHA_EGG", quantity: 300 } });
          }
          // The Events calendar opens with today's reward available.
        }
        return count;
      }, { timeout: 30000 });
      console.log(`Created ${inserted} accounts. Reserved set contains 33 players and 1 admin.`);
      console.table(adminPlayerFixtures.map(({ userId, email, state, status }) => ({ userId, email, state, status })));
    } else {
      const snapshot = await db.$transaction(async tx => {
        // A stable, read-only database snapshot. Excludes password hashes and
        // sessions, and includes asset IDs to catch replacement as well as count changes.
        await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
        return tx.user.findMany({
          where: { id: { in: adminPlayerFixtures.map(fixture => fixture.userId) } },
          orderBy: { id: "asc" },
          select: {
            id: true, normalizedEmail: true, role: true, status: true,
            createdAt: true, updatedAt: true,
            profile: { include: {
              pets: { orderBy: { species: "asc" } },
              equipment: { orderBy: { id: "asc" } },
              grants: { orderBy: { reward: "asc" } },
              wallets: { orderBy: { currencyCode: "asc" } },
              inventory: { orderBy: { itemCode: "asc" } },
              dailyClaims: { orderBy: [{ gameDate: "asc" }, { rewardCode: "asc" }] },
              economyTransactions: { orderBy: { id: "asc" }, include: {
                entries: { orderBy: { id: "asc" } },
                pulls: { orderBy: { position: "asc" } },
              } },
              bannerStates: { orderBy: { bannerPool: "asc" } },
              mail: { orderBy: { id: "asc" }, include: { attachments: { orderBy: { position: "asc" } } } },
              battleStarts: { orderBy: { id: "asc" } },
            } },
          },
        });
      }, { isolationLevel: "RepeatableRead" });
      assert.equal(snapshot.length, adminPlayerFixtures.length, "Prepare the complete fixture set first.");
      const json = JSON.stringify(snapshot, null, 2) + "\n";
      if (mode === "--snapshot") {
        // wx protects the initial evidence from accidental replacement.
        await writeFile(path!, json, { flag: "wx" });
        console.log("Baseline saved.");
      } else {
        assert.equal(json, await readFile(path!, "utf8"), "Persisted fixture data changed since the baseline.");
        console.log("Fixture data matches the baseline.");
      }
    }
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  // Database/connection errors can include credentials. Only show actionable
  // local validation messages and a generic diagnostic for database failures.
  console.error(error instanceof Error && !(error instanceof assert.AssertionError) &&
    /^(Set TEST_DATABASE_URL|Use --seed)/.test(error.message)
    ? error.message : "Preparation failed. Check the test database, migrations, fixture collisions or baseline file.");
  process.exitCode = 1;
});
