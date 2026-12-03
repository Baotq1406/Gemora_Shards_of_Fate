BEGIN;
-- Replace the v3 reward-kind constraint; the separate rarity and shard checks still apply.
ALTER TABLE "SummonPull" DROP CONSTRAINT "SummonPull_check1",
  ADD CONSTRAINT "SummonPull_reward_kind_check"
  CHECK (num_nonnulls(species, "itemCode") = 1 AND ("itemCode" IS NULL OR NOT duplicate));

INSERT INTO "ItemDefinition" (code, name) VALUES ('PRISM_RELIC', 'Prism Relic');
INSERT INTO "EquipmentDefinition" ("itemCode", "atkFlat", "hpFlat") VALUES ('PRISM_RELIC', 20, 160);
COMMIT;
