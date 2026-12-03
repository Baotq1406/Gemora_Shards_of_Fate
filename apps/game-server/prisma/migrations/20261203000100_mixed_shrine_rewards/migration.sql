BEGIN;
ALTER TABLE "SummonPull"
  ALTER COLUMN species DROP NOT NULL,
  ADD COLUMN "itemCode" VARCHAR(32) REFERENCES "EquipmentDefinition"("itemCode") ON UPDATE CASCADE ON DELETE RESTRICT,
  ADD CHECK (num_nonnulls(species, "itemCode") = 1 AND ("itemCode" IS NULL OR (stars < 5 AND NOT duplicate)));
ALTER TABLE "PlayerBannerState" ADD COLUMN "legacyFiveGuarantee" BOOLEAN NOT NULL DEFAULT false;
-- Honor the 50-pull limit once for players already partway through that cycle.
UPDATE "PlayerBannerState" SET "legacyFiveGuarantee" = true WHERE "bannerPool" = 'prism-shrine' AND "pullsSince5" > 0;
COMMIT;
