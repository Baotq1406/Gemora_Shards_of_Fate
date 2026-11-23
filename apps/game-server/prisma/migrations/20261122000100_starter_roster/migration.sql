BEGIN;
ALTER TABLE "PlayerProfile" ADD COLUMN "openingCleared" integer NOT NULL DEFAULT 0 CHECK ("openingCleared" >= 0);
CREATE TABLE "OwnedPet" (
  "profileId" uuid NOT NULL REFERENCES "PlayerProfile"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  species varchar(32) NOT NULL,
  level integer NOT NULL DEFAULT 1 CHECK (level >= 1),
  slot integer CHECK (slot BETWEEN 1 AND 3),
  PRIMARY KEY ("profileId", species)
);
CREATE UNIQUE INDEX "OwnedPet_profileId_slot_key" ON "OwnedPet" ("profileId", slot);
CREATE TABLE "PlayerGrant" (
  "profileId" uuid NOT NULL REFERENCES "PlayerProfile"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  reward varchar(32) NOT NULL,
  "grantedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("profileId", reward)
);
INSERT INTO "PlayerGrant" ("profileId", reward)
SELECT id, 'starter-gem' FROM "PlayerProfile" WHERE "onboardingCompletedAt" IS NOT NULL;
INSERT INTO "OwnedPet" ("profileId", species, slot)
SELECT "profileId", 'gem', 1 FROM "PlayerGrant" WHERE reward = 'starter-gem';
COMMIT;
