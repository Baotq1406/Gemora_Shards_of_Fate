import assert from "node:assert/strict";
import test from "node:test";
import { equipmentCatalog, equipmentDefinition } from "../src/equipment/catalog.ts";
import { shopOffers } from "../src/shop.ts";
import { shrineEquipment, currentGearCode, starterGear, advanceShrineGuarantee, drawShrineReward, resetsDragonGuarantee, shrineRules } from "../src/economy.ts";

// The first ticket selects rarity. The second splits dragons and gear within that rarity.
function draw(ticket, split, sinceFour = 0, sinceFive = 0, limit = shrineRules.fiveWithin) {
  const values = [ticket, split, 0];
  return drawShrineReward(sinceFour, sinceFive, limit, max => {
    const value = values.shift();
    assert.ok(Number.isInteger(max));
    assert.ok(value >= 0 && value < max);
    return value;
  });
}

test("base rate boundaries include fractional percentages and both reward types", () => {
  assert.equal(draw(8, 2).species, "auralis");
  assert.equal(draw(8, 3).itemCode, "PRISM_WARDEN_CREST");
  assert.equal(draw(9, 59).species, "ashclaw");
  assert.equal(draw(108, 60).itemCode, "TIDEGUARD_CREST");
  assert.equal(draw(109, 294).species, "emberhorn");
  assert.equal(draw(999, 295).itemCode, "COPPERTRAIL_CREST");
});

test("the tenth pull keeps the 5-star chance and can award gear; the 80th always awards a dragon", () => {
  assert.equal(draw(8, 0, 9, 78).stars, 5);
  assert.equal(draw(999, 99, 9, 78).itemCode, "TIDEGUARD_CREST");
  assert.equal(draw(999, 0, 9, 79).species, "auralis");
  assert.equal(draw(999, 0, 9, 49, 50).species, "auralis");
  assert.equal(draw(999, 0, 0, 49).stars, 3);
});

test("a 5-star item on pull 79 preserves the dragon guarantee on pull 80", () => {
  const gear = draw(8, 8, 9, 78);
  assert.equal(gear.itemCode, "PRISM_WARDEN_CREST");
  assert.equal(resetsDragonGuarantee(gear), false);
  const dragon = draw(999, 1, 0, 79);
  assert.equal(dragon.species, "noctyra");
  assert.equal(resetsDragonGuarantee(dragon), true);
});

test("ten-pull floors and the 50/80 dragon cycles advance from the actual reward", () => {
  for (const fiveWithin of [50, 80]) {
    let state = { pullsSince4Plus: 0, pullsSince5: 0, fiveWithin };
    for (let position = 1; position <= fiveWithin; position++) {
      const reward = drawShrineReward(state.pullsSince4Plus, state.pullsSince5, state.fiveWithin, max => max - 1);
      state = advanceShrineGuarantee(state, reward);
      if (position === fiveWithin) {
        assert.ok(reward.species);
        assert.deepEqual(state, { pullsSince4Plus: 0, pullsSince5: 0, fiveWithin: 80 });
      } else {
        assert.equal(reward.stars, position % 10 === 0 ? 4 : 3);
        assert.deepEqual(state, { pullsSince4Plus: position % 10, pullsSince5: position, fiveWithin });
      }
    }
    const gear = advanceShrineGuarantee({ pullsSince4Plus: 9, pullsSince5: fiveWithin - 2, fiveWithin }, draw(0, 8));
    assert.deepEqual(gear, { pullsSince4Plus: 0, pullsSince5: fiveWithin - 1, fiveWithin });
  }
});

test("v6 covers every piece once at its own rarity, with no sigils or retired drops", () => {
  const active = Object.values(shrineEquipment).flat();
  assert.equal(new Set(active).size, 39);
  for (const [stars, count, ticket] of [[3, 18, 999], [4, 12, 50], [5, 9, 0]]) {
    assert.equal(shrineEquipment[stars].length, count);
    for (let i = 0; i < count; i++) {
      const rng = [ticket, -1, i];
      const reward = drawShrineReward(0, 0, 80, limit => {
        const value = rng.shift();
        return value === -1 ? limit - 1 : value;
      });
      assert.equal(reward.itemCode, shrineEquipment[stars][i]);
      const gear = equipmentDefinition(reward.itemCode);
      assert.equal(gear.stars, stars);
      assert.ok(gear.set && gear.piece);
    }
  }
  const offers = shopOffers.filter(o => o.group === "Equipment");
  assert.deepEqual(offers.map(o => o.code), [...shrineEquipment[4], ...shrineEquipment[5]]);
  assert.ok(starterGear.every(code => active.includes(code)));
  for (const old of equipmentCatalog.filter(item => !item.set)) {
    const next = currentGearCode(old.code);
    assert.ok(active.includes(next));
    assert.equal(equipmentDefinition(next).stars, old.stars);
    assert.equal(currentGearCode(next), next);
  }
});
