ALTER TABLE "PlayerMail" ADD COLUMN "readAt" TIMESTAMPTZ(3);

UPDATE "PlayerMail" SET "readAt" = "claimedAt" WHERE "claimedAt" IS NOT NULL;
