# Gemora Admin Dashboard

The admin dashboard uses React and TypeScript. Player search, filters, details,
account locking and unlocking, and stage edits use in-memory sample data.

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
through `/api/v1/health/ready`. Both checks run when the page opens, when you
select **Check again**, and every 30 seconds while the page is visible.
