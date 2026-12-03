# Players and Player profile · Data contract

Implemented on 30 November 2026. The TypeScript wire types live in [admin-players.d.ts](../../packages/shared-types/src/admin-players.d.ts), with a compatibility export at [player-contracts.ts](../../apps/game-server/src/admin/player-contracts.ts). Both endpoints and the Players dashboard use these contracts.

## Account list

`GET /api/v1/admin/players` accepts the following optional query parameters.

| Parameter | Meaning |
| --- | --- |
| `q` | Trimmed text, maximum 254 characters. Empty text lists all matching accounts. A UUID searches User.id exactly. Text containing @ searches the complete normalized email. Other text searches a literal substring of the confirmed normalized character name. |
| `status` | ACTIVE or LOCKED. Omission includes both. |
| `character` | READY or NEEDS_PROFILE. Omission includes both. |
| `cursor` | Opaque base64url JSON carrying version 1, createdAt and userId from the previous page. Validate before using it. Reset when filters change. |

Return at most 25 items ordered by User.createdAt descending, then User.id descending. Fetch an additional row to determine whether nextCursor exists. Each list item contains userId, maskedEmail, status, createdAt, characterState and playerName. nextCursor is null at the end. A fixed page size avoids a separate count query for the first version.

Query User with role PLAYER and combine the search and filters with AND. Profiles are optional. READY requires onboardingCompletedAt, playerName and avatarKey, matching the current game rule. The complementary set is NEEDS_PROFILE, including accounts with no profile row and profiles containing only the registration displayName. playerName in the list is null for these accounts.

Email normalization follows auth validation. Character search follows PostgreSQL's existing NFC normalization and lowercase collation used by onboarding, including whitespace normalization. Escape SQL LIKE metacharacters so underscores in names are literal. Keep diacritics. Use bound query parameters.

List email masking is performed by the server, for example qa.players.played@example.test becomes q***@example.test. Full email is available in the authorized profile response.

## Profile

`GET /api/v1/admin/players/:userId` uses the User UUID. Account fields are userId, full email, status, createdAt, updatedAt and characterState. All date strings use ISO 8601 UTC.

character is null for NEEDS_PROFILE. For READY it contains the following saved fields.

| Field | Source and meaning |
| --- | --- |
| profileId, playerName, avatarKey, onboardingCompletedAt | PlayerProfile |
| openingCleared | Saved count of cleared opening stages |
| pets | OwnedPet species, level and slot. Null slot means outside the active team. Names and icons resolve from the existing pet catalog. |
| equipment | OwnedEquipment ID, itemCode, equippedSpecies and equipSlot, plus name from the existing item definition. Null equipment association means unequipped. |
| wallets | One GOLD entry. The balance is null until the wallet row exists. |
| gachaEggs | Quantity of RAINBOW_GACHA_EGG in InventoryStack, or zero for an empty stack. |

Use stable ordering for arrays, pets by species and equipment by ID. Return a consistent read of the account and owned rows when multiple database reads are needed. Read routes never invoke Home, dailyLogin, grantPet, grantStarterGear or account/profile/wallet initialization. Missing data remains visible as missing data.

Both endpoints require the existing administrator guards. Missing/expired session returns 401, PLAYER returns 403, malformed query/UUID/cursor returns 400 and an absent PLAYER target returns 404. A player account with no character returns 200. Empty search results return items [] and nextCursor null. Existing origin, rate limit and no-store policies apply. Password hashes, session tokens and authentication-provider subjects are excluded from DTOs.

## Prepared accounts

The reserved fixture set has 33 PLAYER accounts and one ADMIN account. All use the test-only password `Gemora-QA-only-2026!`. The fixtures use the example.test email domain and fixed UUIDs. Each Account ID below has the prefix `a1100000-0000-4000-8000-`; append the suffix shown.

| Suffix | Email | Initial state |
| --- | --- | --- |
| 000000000001 | qa.players.no-profile@example.test | Active, no PlayerProfile row |
| 000000000002 | qa.players.onboarding@example.test | Active, registration profile only |
| 000000000003 | qa.players.played@example.test | QA Bảo_Long, openingCleared 1, Gem level 1 in slot 1 and Leafwing level 4 in slot 2, four starter equipment copies, Fang Charm equipped to Gem, 1500 Gold and 300 Rainbow Gacha Eggs |
| 000000000004 | qa.players.locked@example.test | QA Locked, locked account, Gem and starter equipment |
| 000000000005 | qa.players.zero-wallet@example.test | QA Bảo Moon, Gold wallet at 0, empty egg inventory |
| 000000000006 | qa.players.daily-pending@example.test | QA Daily, Gem and starter equipment, daily rewards never claimed |
| 000000000007 | qa.players.legacy-grants@example.test | QA Legacy, completed character with starter pets, equipment and grant markers absent |
| 000000000008 | qa.players.admin@example.test | ADMIN with no profile, for role and list-exclusion checks |
| 000000000101–000000000126 | qa.players.page-01@example.test through qa.players.page-26@example.test | 26 incomplete profiles with identical account creation timestamps, for page-boundary checks |

Profile UUIDs have prefix `a1200000-0000-4000-8000-` with the same suffix. Account creation timestamps are identical across all fixtures to exercise the secondary ID sort. Asset IDs are generated on first creation and preserved on subsequent preparation runs.

The balances in the played fixture are synthetic starting state. Its economy ledger is initially empty. Use game actions when preparing transaction-history scenarios. DailyClaim is empty for every fixture at creation, including QA Daily. Opening Home reads the calendar. Claiming from Events grants the daily reward.

## Preparation and baseline evidence

In apps/game-server, set TEST_DATABASE_URL to a separate PostgreSQL database whose name ends in _test and apply existing migrations using DATABASE_URL set to that same test connection. Then run the following commands from the project root.

```powershell
npm.cmd run admin:prepare-players -w @gemora/game-server
npm.cmd run admin:prepare-players -w @gemora/game-server -- --snapshot ../../tmp/admin-player-qa/baseline.json
npm.cmd run admin:prepare-players -w @gemora/game-server -- --verify ../../tmp/admin-player-qa/baseline.json
```

The preparation script reads TEST_DATABASE_URL explicitly and does not fall back to the development connection. It creates the batch in one transaction and serializes concurrent preparation runs. Rerunning it preserves existing accounts and assets. Fixture ID or email conflicts fail the transaction. The snapshot includes saved account/profile fields, pets, equipment, grant markers, wallets, inventory, daily claims, economy entries and related data. It excludes password hashes and sessions. Snapshot reads use a repeatable-read, read-only transaction.

Create the initial baseline before visiting Home. Repeat lookup, profile opening, refresh and concurrent profile reads, then run --verify against that baseline. Use a new file for a new baseline, existing evidence is protected against overwrite. A baseline mismatch exits with an error. The subsequent real Home reward check is performed after this comparison.

## API and dashboard checks

After preparing the fixture database, build the server and dashboard. With TEST_DATABASE_URL pointing to that same database, run `npm run test:admin -w @gemora/game-server` and `npm run test:players -w @gemora/admin-dashboard`. The browser test launches its own API and dashboard preview and uses real account data. It covers desktop 1366 px and mobile 390 px, email/ID/Unicode lookup, pagination, profile refresh, Back/Forward, F5, missing characters/wallets, 404, 403, 401, server errors and connection recovery.

For an environment where tsx cannot start, the equivalent server command after building is `node --test apps/game-server/dist/test/admin-players.integration.test.js` from the project root. Profiles are read inside a database-enforced read-only, repeatable-read transaction. The regression test also checks that reading legacy missing grants leaves them missing and that the pending daily gift remains claimable.

## Local preparation result

The existing development PostgreSQL role could not create a database. A dedicated local PostgreSQL 18 instance was initialized using the installed PostgreSQL tools. Its data directory is `tmp/admin-player-qa/pgdata` under the project root and it listens only on 127.0.0.1, port 55439. Its connection is `postgresql://gemora_qa@127.0.0.1:55439/gemora_admin_test`. Local connections use trust authentication for this isolated QA instance.

All seven migrations were applied and 34 fixture accounts were created. The initial comparison file is `tmp/admin-player-qa/baseline.json`. The second preparation run created zero accounts and matched that baseline. Seven active scenario accounts authenticated successfully through AuthService, and the locked scenario was rejected. QA Daily was verified inside a rolled-back transaction to receive 3 Prism Stones on the first daily claim and 0 on the second. Its saved claim history and the baseline remain unchanged.

The server build passed with the installed schema engine copied into the writable QA directory. This execution environment's tsx launcher failed while obtaining the Windows user identity, so preparation was executed from the compiled script. From the project root, the equivalent commands are:

```powershell
$env:TEST_DATABASE_URL = 'postgresql://gemora_qa@127.0.0.1:55439/gemora_admin_test'
$env:PRISMA_SCHEMA_ENGINE_BINARY = 'D:/DNTN/Gemora_Shards_of_Fate/tmp/admin-player-qa/schema-engine.exe'
npm.cmd run build -w @gemora/game-server
Push-Location apps/game-server
node dist/scripts/prepare-admin-players.js
node dist/scripts/prepare-admin-players.js --verify ../../tmp/admin-player-qa/baseline.json
Pop-Location
```

The QA PostgreSQL process is running after preparation. If it is stopped or the machine is restarted, start it from the project root using:

```powershell
Start-Process -FilePath 'C:/Program Files/PostgreSQL/18/bin/postgres.exe' -ArgumentList @('-D', 'D:/DNTN/Gemora_Shards_of_Fate/tmp/admin-player-qa/pgdata', '-h', '127.0.0.1', '-p', '55439') -WindowStyle Hidden
```
