# Gemora Admin Dashboard

The admin dashboard uses React and TypeScript. **Players** searches real accounts
by account ID, full email, or character name. It supports account/character
filters, cursor pagination, and saved profiles with pets, equipment and wallets.
Search and profile navigation survive refresh and browser Back/Forward.
Stage edits use in-memory sample data.

**Pets** reads the same catalog as the game client from
`@gemora/game-core/catalog`. The table shows each pet's element and whether it
can join a team. Battle pet details include base stats, a skill and an ultimate.
Name and element edits apply to the dashboard preview until the page reloads.

```powershell
npm.cmd run dev:admin
```

With the backend running on port `3000`, open the [dashboard](http://localhost:8081)
and sign in with an `ADMIN` account. The dashboard verifies the session through
`/api/v1/admin/me`.

**Service status** checks the Game API through `/api/v1/health` and PostgreSQL
through the authenticated `/api/v1/admin/health/ready`. Both checks run when the page opens, when you
select **Check again**, and every 30 seconds while the page is visible.

The [player operations plan](../../docs/admin/ADMIN_PLAYER_OPERATIONS_PLAN.md)
covers account lookup, transaction history, locking and unlocking, the audit
log, and how the dashboard will count recently active accounts.

Player API contracts and prepared QA accounts are documented in
[ADMIN_PLAYERS_DATA_CONTRACT.md](../../docs/admin/ADMIN_PLAYERS_DATA_CONTRACT.md).

After building the server and dashboard, set TEST_DATABASE_URL to the prepared
test database and run the real-API browser checks:

```powershell
npm.cmd run test:players -w @gemora/admin-dashboard
```

The test starts an isolated API process and dashboard preview, checks desktop and
mobile flows, and closes both processes afterward. Screenshots are saved under
the project's test-results directory.
