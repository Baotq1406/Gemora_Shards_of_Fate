CREATE TABLE "EquipmentDefinition" (
  "itemCode" VARCHAR(32) PRIMARY KEY REFERENCES "ItemDefinition"(code) ON DELETE RESTRICT ON UPDATE CASCADE,
  "atkFlat" INT NOT NULL DEFAULT 0 CHECK ("atkFlat" >= 0),
  "hpFlat" INT NOT NULL DEFAULT 0 CHECK ("hpFlat" >= 0),
  "speedFlat" INT NOT NULL DEFAULT 0 CHECK ("speedFlat" >= 0),
  "critRateBp" INT NOT NULL DEFAULT 0 CHECK ("critRateBp" >= 0),
  "critDamageBp" INT NOT NULL DEFAULT 0 CHECK ("critDamageBp" >= 0),
  "dodgeRateBp" INT NOT NULL DEFAULT 0 CHECK ("dodgeRateBp" >= 0)
);

CREATE TABLE "OwnedEquipment" (
  id UUID PRIMARY KEY,
  "profileId" UUID NOT NULL REFERENCES "PlayerProfile"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "itemCode" VARCHAR(32) NOT NULL REFERENCES "EquipmentDefinition"("itemCode") ON DELETE RESTRICT ON UPDATE CASCADE,
  "equippedSpecies" VARCHAR(32),
  "equipSlot" INT,
  FOREIGN KEY ("profileId","equippedSpecies") REFERENCES "OwnedPet"("profileId",species),
  CHECK (("equippedSpecies" IS NULL) = ("equipSlot" IS NULL)),
  CHECK ("equipSlot" BETWEEN 1 AND 3)
);
CREATE UNIQUE INDEX "OwnedEquipment_profileId_equippedSpecies_equipSlot_key" ON "OwnedEquipment"("profileId","equippedSpecies","equipSlot");

CREATE TABLE "BattleStart" (
  id UUID PRIMARY KEY,
  "profileId" UUID NOT NULL REFERENCES "PlayerProfile"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  stage INT NOT NULL,
  rules INT NOT NULL,
  team JSONB NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "BattleStart_profileId_createdAt_idx" ON "BattleStart"("profileId","createdAt");

INSERT INTO "ItemDefinition" (code,name) VALUES
  ('FANG_CHARM','Fang Charm'), ('WIND_FEATHER','Wind Feather'), ('RUBY_LENS','Ruby Lens'), ('VITAL_SEED','Vital Seed');
INSERT INTO "EquipmentDefinition" ("itemCode","atkFlat","critRateBp") VALUES ('FANG_CHARM',20,500);
INSERT INTO "EquipmentDefinition" ("itemCode","speedFlat","dodgeRateBp") VALUES ('WIND_FEATHER',12,300);
INSERT INTO "EquipmentDefinition" ("itemCode","critDamageBp") VALUES ('RUBY_LENS',2500);
INSERT INTO "EquipmentDefinition" ("itemCode","hpFlat") VALUES ('VITAL_SEED',160);
