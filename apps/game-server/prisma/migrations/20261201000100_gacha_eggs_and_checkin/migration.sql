BEGIN;

-- Keep the original currency type on EconomyEntry so every old receipt stays readable.
ALTER TYPE "CurrencyCode" RENAME TO "LedgerCurrencyCode";
CREATE TYPE "CurrencyCode" AS ENUM ('GOLD');
ALTER TYPE "EconomyKind" ADD VALUE 'CHECKIN_CLAIM';

-- Demo stones are retired without conversion. Collecting a mixed old mail still
-- grants its remaining attachments. Completed payments remain in EconomyEntry.
DELETE FROM "PlayerWallet" WHERE "currencyCode" = 'PRISM_STONE';
DELETE FROM "MailAttachment" WHERE "currencyCode" = 'PRISM_STONE';
ALTER TABLE "PlayerWallet" ALTER COLUMN "currencyCode" TYPE "CurrencyCode"
    USING "currencyCode"::text::"CurrencyCode";
ALTER TABLE "MailAttachment" ALTER COLUMN "currencyCode" TYPE "CurrencyCode"
    USING "currencyCode"::text::"CurrencyCode";

INSERT INTO "ItemDefinition" (code, name) VALUES ('RAINBOW_GACHA_EGG', 'Rainbow Gacha Egg');

ALTER TABLE "DailyClaim" ADD COLUMN "cycleDay" SMALLINT;
ALTER TABLE "DailyClaim" ADD CONSTRAINT "DailyClaim_checkin_cycle_day" CHECK (
  CASE WHEN "rewardCode" = 'CHECKIN_7D_V1'
    THEN "cycleDay" IS NOT NULL AND "cycleDay" BETWEEN 1 AND 7
    ELSE "cycleDay" IS NULL END
);

COMMIT;
