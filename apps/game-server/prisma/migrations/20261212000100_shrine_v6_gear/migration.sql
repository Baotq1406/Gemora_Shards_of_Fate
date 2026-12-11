-- Only current ownership changes. SummonPull and EconomyEntry are historical receipts.
-- The item codes are disjoint, so re-running the conversion cannot duplicate a copy.
BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE "OwnedEquipment" IN SHARE ROW EXCLUSIVE MODE;
UPDATE "OwnedEquipment" AS owned
SET "itemCode" = replacement.new_code
FROM (VALUES
  ('VITAL_SEED', 'BUDSCOUT_COLLAR'),
  ('WIND_FEATHER', 'CLOUDTUFT_BRACER'),
  ('FANG_CHARM', 'FROSTFIN_CREST'),
  ('RUBY_LENS', 'FROSTFIN_BRACER'),
  ('PRISM_RELIC', 'SUNFORGE_SOVEREIGN_COLLAR')
) AS replacement(old_code, new_code)
WHERE owned."itemCode" = replacement.old_code;
COMMIT;
