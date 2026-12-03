/**
 * Reserved QA accounts for player lookup. This module only describes fixtures.
 * The preparation script creates them exclusively in a separate _test database.
 * Fixed IDs make manual lookup and before/after comparisons reproducible.
 */
export const fixturePassword = "Gemora-QA-only-2026!";
const accountId = (index: number) =>
  `a1100000-0000-4000-8000-${String(index).padStart(12, "0")}`;
export const profileId = (index: number) =>
  `a1200000-0000-4000-8000-${String(index).padStart(12, "0")}`;

export const adminPlayerFixtures = [
  { index: 1, key: "no-profile", role: "PLAYER", status: "ACTIVE", state: "absent" },
  { index: 2, key: "onboarding", role: "PLAYER", status: "ACTIVE", state: "incomplete" },
  { index: 3, key: "played", role: "PLAYER", status: "ACTIVE", state: "rich", name: "QA Bảo_Long" },
  { index: 4, key: "locked", role: "PLAYER", status: "LOCKED", state: "ready", name: "QA Locked" },
  { index: 5, key: "zero-wallet", role: "PLAYER", status: "ACTIVE", state: "zero", name: "QA Bảo Moon" },
  { index: 6, key: "daily-pending", role: "PLAYER", status: "ACTIVE", state: "ready", name: "QA Daily" },
  { index: 7, key: "legacy-grants", role: "PLAYER", status: "ACTIVE", state: "legacy", name: "QA Legacy" },
  { index: 8, key: "admin", role: "ADMIN", status: "ACTIVE", state: "absent" },
  ...Array.from({ length: 26 }, (_, offset) => ({
    index: 101 + offset, key: `page-${String(offset + 1).padStart(2, "0")}`,
    role: "PLAYER", status: "ACTIVE", state: "incomplete",
  } as const)),
] as const;

export const preparedAdminPlayers = adminPlayerFixtures.map(fixture => ({
  ...fixture,
  userId: accountId(fixture.index),
  email: `qa.players.${fixture.key}@example.test`,
}));
