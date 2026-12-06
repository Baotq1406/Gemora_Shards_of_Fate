-- Rename the definition in place so every stack and historical entry keeps its identity.
UPDATE "ItemDefinition" SET "name" = 'Dragon Seal' WHERE "code" = 'MEMORY_SHARD';
INSERT INTO "ItemDefinition" ("code","name") VALUES
  ('PET_EXP_BERRY_SMALL','Small EXP Berry'),
  ('PET_EXP_BERRY_MEDIUM','Medium EXP Berry'),
  ('PET_EXP_BERRY_LARGE','Large EXP Berry'),
  ('PET_CAP_CRYSTAL_30','Ascension Crystal I'),
  ('PET_CAP_CRYSTAL_40','Ascension Crystal II'),
  ('PET_CAP_CRYSTAL_50','Ascension Crystal III');
