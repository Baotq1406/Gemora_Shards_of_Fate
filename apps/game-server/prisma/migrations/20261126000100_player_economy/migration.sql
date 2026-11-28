BEGIN;

-- CreateEnum
CREATE TYPE "CurrencyCode" AS ENUM ('PRISM_STONE', 'GOLD');

-- CreateEnum
CREATE TYPE "EconomyKind" AS ENUM ('DAILY_LOGIN', 'SUMMON', 'EXCHANGE', 'MAIL_CLAIM');

-- CreateTable
CREATE TABLE "PlayerWallet" (
    "profileId" UUID NOT NULL,
    "currencyCode" "CurrencyCode" NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PlayerWallet_pkey" PRIMARY KEY ("profileId","currencyCode")
);

-- CreateTable
CREATE TABLE "ItemDefinition" (
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(80) NOT NULL,

    CONSTRAINT "ItemDefinition_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "InventoryStack" (
    "profileId" UUID NOT NULL,
    "itemCode" VARCHAR(32) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "InventoryStack_pkey" PRIMARY KEY ("profileId","itemCode")
);

-- CreateTable
CREATE TABLE "EconomyTransaction" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "kind" "EconomyKind" NOT NULL,
    "requestKey" VARCHAR(80) NOT NULL,
    "argument" VARCHAR(64),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EconomyTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EconomyEntry" (
    "id" UUID NOT NULL,
    "transactionId" UUID NOT NULL,
    "currencyCode" "CurrencyCode",
    "itemCode" VARCHAR(32),
    "species" VARCHAR(32),
    "delta" INTEGER NOT NULL,

    CONSTRAINT "EconomyEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyClaim" (
    "profileId" UUID NOT NULL,
    "rewardCode" VARCHAR(32) NOT NULL,
    "gameDate" DATE NOT NULL,
    "transactionId" UUID NOT NULL,

    CONSTRAINT "DailyClaim_pkey" PRIMARY KEY ("profileId","rewardCode","gameDate")
);

-- CreateTable
CREATE TABLE "PlayerBannerState" (
    "profileId" UUID NOT NULL,
    "bannerPool" VARCHAR(32) NOT NULL,
    "pullsSince4Plus" INTEGER NOT NULL DEFAULT 0,
    "pullsSince5" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PlayerBannerState_pkey" PRIMARY KEY ("profileId","bannerPool")
);

-- CreateTable
CREATE TABLE "SummonPull" (
    "transactionId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "bannerVersion" VARCHAR(40) NOT NULL,
    "species" VARCHAR(32) NOT NULL,
    "stars" INTEGER NOT NULL,
    "duplicate" BOOLEAN NOT NULL,
    "shardsGranted" INTEGER NOT NULL,

    CONSTRAINT "SummonPull_pkey" PRIMARY KEY ("transactionId","position")
);

-- CreateTable
CREATE TABLE "PlayerMail" (
    "id" UUID NOT NULL,
    "profileId" UUID NOT NULL,
    "subject" VARCHAR(160) NOT NULL,
    "sourceKey" VARCHAR(80) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3),
    "claimedAt" TIMESTAMPTZ(3),
    "transactionId" UUID,

    CONSTRAINT "PlayerMail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MailAttachment" (
    "mailId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "currencyCode" "CurrencyCode",
    "itemCode" VARCHAR(32),
    "species" VARCHAR(32),
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "MailAttachment_pkey" PRIMARY KEY ("mailId","position")
);

-- CreateIndex
CREATE INDEX "EconomyTransaction_profileId_createdAt_id_idx" ON "EconomyTransaction"("profileId", "createdAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "EconomyTransaction_profileId_kind_requestKey_key" ON "EconomyTransaction"("profileId", "kind", "requestKey");

-- CreateIndex
CREATE UNIQUE INDEX "EconomyTransaction_profileId_id_key" ON "EconomyTransaction"("profileId", "id");

-- CreateIndex
CREATE INDEX "EconomyEntry_transactionId_idx" ON "EconomyEntry"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "DailyClaim_profileId_transactionId_key" ON "DailyClaim"("profileId", "transactionId");

-- CreateIndex
CREATE INDEX "PlayerMail_profileId_createdAt_id_idx" ON "PlayerMail"("profileId", "createdAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerMail_profileId_sourceKey_key" ON "PlayerMail"("profileId", "sourceKey");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerMail_profileId_transactionId_key" ON "PlayerMail"("profileId", "transactionId");

-- AddForeignKey
ALTER TABLE "PlayerWallet" ADD CONSTRAINT "PlayerWallet_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryStack" ADD CONSTRAINT "InventoryStack_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryStack" ADD CONSTRAINT "InventoryStack_itemCode_fkey" FOREIGN KEY ("itemCode") REFERENCES "ItemDefinition"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EconomyTransaction" ADD CONSTRAINT "EconomyTransaction_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EconomyEntry" ADD CONSTRAINT "EconomyEntry_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "EconomyTransaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EconomyEntry" ADD CONSTRAINT "EconomyEntry_itemCode_fkey" FOREIGN KEY ("itemCode") REFERENCES "ItemDefinition"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyClaim" ADD CONSTRAINT "DailyClaim_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyClaim" ADD CONSTRAINT "DailyClaim_profileId_transactionId_fkey" FOREIGN KEY ("profileId", "transactionId") REFERENCES "EconomyTransaction"("profileId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerBannerState" ADD CONSTRAINT "PlayerBannerState_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SummonPull" ADD CONSTRAINT "SummonPull_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "EconomyTransaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerMail" ADD CONSTRAINT "PlayerMail_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerMail" ADD CONSTRAINT "PlayerMail_profileId_transactionId_fkey" FOREIGN KEY ("profileId", "transactionId") REFERENCES "EconomyTransaction"("profileId", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MailAttachment" ADD CONSTRAINT "MailAttachment_mailId_fkey" FOREIGN KEY ("mailId") REFERENCES "PlayerMail"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MailAttachment" ADD CONSTRAINT "MailAttachment_itemCode_fkey" FOREIGN KEY ("itemCode") REFERENCES "ItemDefinition"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlayerWallet" ADD CHECK (balance >= 0);
ALTER TABLE "InventoryStack" ADD CHECK (quantity >= 0);
ALTER TABLE "EconomyEntry" ADD CHECK (num_nonnulls("currencyCode", "itemCode", species) = 1 AND delta <> 0 AND (species IS NULL OR delta = 1));
ALTER TABLE "MailAttachment" ADD CHECK (position >= 1 AND num_nonnulls("currencyCode", "itemCode", species) = 1 AND quantity > 0 AND (species IS NULL OR quantity = 1));
ALTER TABLE "PlayerMail" ADD CHECK (("claimedAt" IS NULL) = ("transactionId" IS NULL));
ALTER TABLE "PlayerBannerState" ADD CHECK ("pullsSince4Plus" >= 0 AND "pullsSince5" >= "pullsSince4Plus");
ALTER TABLE "SummonPull" ADD CHECK (position BETWEEN 1 AND 10 AND stars BETWEEN 3 AND 5 AND ((duplicate AND "shardsGranted" > 0) OR (NOT duplicate AND "shardsGranted" = 0)));

INSERT INTO "ItemDefinition" (code, name) VALUES ('MEMORY_SHARD', 'Memory Shard');
COMMIT;
