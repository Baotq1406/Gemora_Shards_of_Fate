INSERT INTO "ItemDefinition" ("code", "name") VALUES
  ('PRISM_SUMMON_TICKET', 'Prism Summon Ticket'),
  ('PET_EXP_BERRY_SMALL', 'Small EXP Berry')
ON CONFLICT ("code") DO NOTHING;

CREATE TABLE "CampaignStageProgress" (
  "profileId" UUID NOT NULL REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "realm" VARCHAR(24) NOT NULL,
  "stage" SMALLINT NOT NULL CHECK ("stage" > 0),
  "bestStars" SMALLINT NOT NULL CHECK ("bestStars" BETWEEN 1 AND 3),
  "rewardedStars" SMALLINT NOT NULL CHECK ("rewardedStars" BETWEEN 0 AND "bestStars"),
  PRIMARY KEY ("profileId", "realm", "stage")
);

CREATE TABLE "CampaignRewardReceipt" (
  "transactionId" UUID PRIMARY KEY,
  "profileId" UUID NOT NULL,
  "rewardVersion" SMALLINT NOT NULL CHECK ("rewardVersion" > 0),
  "reward" JSONB NOT NULL,
  "pending" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
  UNIQUE ("profileId", "transactionId"),
  FOREIGN KEY ("profileId", "transactionId") REFERENCES "EconomyTransaction"("profileId", "id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

