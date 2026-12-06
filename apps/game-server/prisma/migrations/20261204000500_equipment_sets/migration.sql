-- Add set metadata alongside existing definitions and preserve all owned copies.
CREATE TABLE "EquipmentSet" (
  "code" VARCHAR(32) NOT NULL PRIMARY KEY,
  "name" VARCHAR(80) NOT NULL,
  "stars" SMALLINT NOT NULL,
  "effectKey" VARCHAR(32),
  CONSTRAINT "EquipmentSet_stars_effect_check"
    CHECK (("stars" = 3 AND "effectKey" IS NULL) OR ("stars" IN (4, 5) AND "effectKey" IS NOT NULL))
);

ALTER TABLE "EquipmentDefinition"
  ADD COLUMN "setCode" VARCHAR(32),
  ADD COLUMN "pieceType" VARCHAR(8),
  ADD CONSTRAINT "EquipmentDefinition_setCode_fkey"
    FOREIGN KEY ("setCode") REFERENCES "EquipmentSet"("code") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "EquipmentDefinition_set_piece_check"
    CHECK (("setCode" IS NULL AND "pieceType" IS NULL) OR
      ("setCode" IS NOT NULL AND "pieceType" IS NOT NULL AND "pieceType" IN ('crest', 'collar', 'bracer')));

CREATE UNIQUE INDEX "EquipmentDefinition_setCode_pieceType_key"
  ON "EquipmentDefinition"("setCode", "pieceType");

INSERT INTO "EquipmentSet" ("code", "name", "stars", "effectKey") VALUES
  ('COPPERTRAIL', 'Coppertrail', 3, NULL),
  ('SKYHIDE', 'Skyhide', 3, NULL),
  ('BUDSCOUT', 'Budscout', 3, NULL),
  ('SHELLSKIP', 'Shellskip', 3, NULL),
  ('CINDERPATCH', 'Cinderpatch', 3, NULL),
  ('CLOUDTUFT', 'Cloudtuft', 3, NULL),
  ('TIDEGUARD', 'Tideguard', 4, 'TIDEGUARD'),
  ('VERDANT_SENTINEL', 'Verdant Sentinel', 4, 'VERDANT_SENTINEL'),
  ('HONEYBLOOM', 'Honeybloom', 4, 'HONEYBLOOM'),
  ('FROSTFIN', 'Frostfin', 4, 'FROSTFIN'),
  ('PRISM_WARDEN', 'Prism Warden', 5, 'PRISM_WARDEN'),
  ('ECLIPSE_REGENT', 'Eclipse Regent', 5, 'ECLIPSE_REGENT'),
  ('SUNFORGE_SOVEREIGN', 'Sunforge Sovereign', 5, 'SUNFORGE_SOVEREIGN');

INSERT INTO "ItemDefinition" ("code", "name") VALUES
  ('COPPERTRAIL_CREST', 'Coppertrail Crest'),
  ('COPPERTRAIL_COLLAR', 'Coppertrail Collar'),
  ('COPPERTRAIL_BRACER', 'Coppertrail Bracer'),
  ('SKYHIDE_CREST', 'Skyhide Crest'),
  ('SKYHIDE_COLLAR', 'Skyhide Collar'),
  ('SKYHIDE_BRACER', 'Skyhide Bracer'),
  ('BUDSCOUT_CREST', 'Budscout Crest'),
  ('BUDSCOUT_COLLAR', 'Budscout Collar'),
  ('BUDSCOUT_BRACER', 'Budscout Bracer'),
  ('SHELLSKIP_CREST', 'Shellskip Crest'),
  ('SHELLSKIP_COLLAR', 'Shellskip Collar'),
  ('SHELLSKIP_BRACER', 'Shellskip Bracer'),
  ('CINDERPATCH_CREST', 'Cinderpatch Crest'),
  ('CINDERPATCH_COLLAR', 'Cinderpatch Collar'),
  ('CINDERPATCH_BRACER', 'Cinderpatch Bracer'),
  ('CLOUDTUFT_CREST', 'Cloudtuft Crest'),
  ('CLOUDTUFT_COLLAR', 'Cloudtuft Collar'),
  ('CLOUDTUFT_BRACER', 'Cloudtuft Bracer'),
  ('TIDEGUARD_CREST', 'Tideguard Crest'),
  ('TIDEGUARD_COLLAR', 'Tideguard Collar'),
  ('TIDEGUARD_BRACER', 'Tideguard Bracer'),
  ('VERDANT_SENTINEL_CREST', 'Verdant Sentinel Crest'),
  ('VERDANT_SENTINEL_COLLAR', 'Verdant Sentinel Collar'),
  ('VERDANT_SENTINEL_BRACER', 'Verdant Sentinel Bracer'),
  ('HONEYBLOOM_CREST', 'Honeybloom Crest'),
  ('HONEYBLOOM_COLLAR', 'Honeybloom Collar'),
  ('HONEYBLOOM_BRACER', 'Honeybloom Bracer'),
  ('FROSTFIN_CREST', 'Frostfin Crest'),
  ('FROSTFIN_COLLAR', 'Frostfin Collar'),
  ('FROSTFIN_BRACER', 'Frostfin Bracer'),
  ('PRISM_WARDEN_CREST', 'Prism Warden Crest'),
  ('PRISM_WARDEN_COLLAR', 'Prism Warden Collar'),
  ('PRISM_WARDEN_BRACER', 'Prism Warden Bracer'),
  ('ECLIPSE_REGENT_CREST', 'Eclipse Regent Crest'),
  ('ECLIPSE_REGENT_COLLAR', 'Eclipse Regent Collar'),
  ('ECLIPSE_REGENT_BRACER', 'Eclipse Regent Bracer'),
  ('SUNFORGE_SOVEREIGN_CREST', 'Sunforge Sovereign Crest'),
  ('SUNFORGE_SOVEREIGN_COLLAR', 'Sunforge Sovereign Collar'),
  ('SUNFORGE_SOVEREIGN_BRACER', 'Sunforge Sovereign Bracer');

INSERT INTO "EquipmentDefinition"
  ("itemCode", "setCode", "pieceType", "atkFlat", "hpFlat", "speedFlat", "critRateBp", "critDamageBp", "dodgeRateBp") VALUES
  ('COPPERTRAIL_CREST', 'COPPERTRAIL', 'crest', 10, 0, 0, 0, 0, 0),
  ('COPPERTRAIL_COLLAR', 'COPPERTRAIL', 'collar', 0, 75, 0, 0, 0, 0),
  ('COPPERTRAIL_BRACER', 'COPPERTRAIL', 'bracer', 6, 0, 0, 100, 0, 0),
  ('SKYHIDE_CREST', 'SKYHIDE', 'crest', 0, 0, 4, 0, 0, 0),
  ('SKYHIDE_COLLAR', 'SKYHIDE', 'collar', 0, 65, 0, 0, 0, 0),
  ('SKYHIDE_BRACER', 'SKYHIDE', 'bracer', 5, 0, 0, 0, 0, 100),
  ('BUDSCOUT_CREST', 'BUDSCOUT', 'crest', 6, 25, 0, 0, 0, 0),
  ('BUDSCOUT_COLLAR', 'BUDSCOUT', 'collar', 0, 95, 0, 0, 0, 0),
  ('BUDSCOUT_BRACER', 'BUDSCOUT', 'bracer', 5, 45, 0, 0, 0, 0),
  ('SHELLSKIP_CREST', 'SHELLSKIP', 'crest', 0, 45, 0, 0, 0, 100),
  ('SHELLSKIP_COLLAR', 'SHELLSKIP', 'collar', 0, 95, 0, 0, 0, 0),
  ('SHELLSKIP_BRACER', 'SHELLSKIP', 'bracer', 0, 25, 3, 0, 0, 0),
  ('CINDERPATCH_CREST', 'CINDERPATCH', 'crest', 10, 0, 0, 0, 0, 0),
  ('CINDERPATCH_COLLAR', 'CINDERPATCH', 'collar', 0, 40, 0, 100, 0, 0),
  ('CINDERPATCH_BRACER', 'CINDERPATCH', 'bracer', 8, 0, 0, 0, 400, 0),
  ('CLOUDTUFT_CREST', 'CLOUDTUFT', 'crest', 0, 30, 3, 0, 0, 0),
  ('CLOUDTUFT_COLLAR', 'CLOUDTUFT', 'collar', 0, 80, 0, 0, 0, 0),
  ('CLOUDTUFT_BRACER', 'CLOUDTUFT', 'bracer', 0, 0, 3, 0, 0, 100),
  ('TIDEGUARD_CREST', 'TIDEGUARD', 'crest', 8, 45, 0, 0, 0, 0),
  ('TIDEGUARD_COLLAR', 'TIDEGUARD', 'collar', 0, 135, 0, 0, 0, 0),
  ('TIDEGUARD_BRACER', 'TIDEGUARD', 'bracer', 0, 0, 5, 0, 0, 150),
  ('VERDANT_SENTINEL_CREST', 'VERDANT_SENTINEL', 'crest', 8, 65, 0, 0, 0, 0),
  ('VERDANT_SENTINEL_COLLAR', 'VERDANT_SENTINEL', 'collar', 0, 155, 0, 0, 0, 0),
  ('VERDANT_SENTINEL_BRACER', 'VERDANT_SENTINEL', 'bracer', 0, 60, 3, 0, 0, 0),
  ('HONEYBLOOM_CREST', 'HONEYBLOOM', 'crest', 8, 45, 0, 0, 0, 0),
  ('HONEYBLOOM_COLLAR', 'HONEYBLOOM', 'collar', 0, 125, 0, 0, 0, 0),
  ('HONEYBLOOM_BRACER', 'HONEYBLOOM', 'bracer', 0, 65, 4, 0, 0, 0),
  ('FROSTFIN_CREST', 'FROSTFIN', 'crest', 15, 0, 0, 300, 0, 0),
  ('FROSTFIN_COLLAR', 'FROSTFIN', 'collar', 0, 105, 3, 0, 0, 0),
  ('FROSTFIN_BRACER', 'FROSTFIN', 'bracer', 14, 0, 0, 0, 800, 0),
  ('PRISM_WARDEN_CREST', 'PRISM_WARDEN', 'crest', 14, 90, 0, 0, 0, 0),
  ('PRISM_WARDEN_COLLAR', 'PRISM_WARDEN', 'collar', 0, 205, 4, 0, 0, 0),
  ('PRISM_WARDEN_BRACER', 'PRISM_WARDEN', 'bracer', 10, 110, 0, 0, 0, 0),
  ('ECLIPSE_REGENT_CREST', 'ECLIPSE_REGENT', 'crest', 18, 0, 0, 600, 0, 0),
  ('ECLIPSE_REGENT_COLLAR', 'ECLIPSE_REGENT', 'collar', 0, 185, 3, 0, 0, 0),
  ('ECLIPSE_REGENT_BRACER', 'ECLIPSE_REGENT', 'bracer', 17, 0, 0, 0, 1600, 0),
  ('SUNFORGE_SOVEREIGN_CREST', 'SUNFORGE_SOVEREIGN', 'crest', 22, 0, 0, 400, 0, 0),
  ('SUNFORGE_SOVEREIGN_COLLAR', 'SUNFORGE_SOVEREIGN', 'collar', 8, 160, 0, 0, 0, 0),
  ('SUNFORGE_SOVEREIGN_BRACER', 'SUNFORGE_SOVEREIGN', 'bracer', 22, 0, 0, 0, 1200, 0);
