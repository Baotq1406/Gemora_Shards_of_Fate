import assert from "node:assert/strict";
import test from "node:test";
import { advanceShrineGuarantee, drawShrineReward, resetsDragonGuarantee, shrineRules } from "../src/economy.ts";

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
  assert.equal(draw(8, 3).itemCode, "PRISM_RELIC");
  assert.equal(draw(9, 59).species, "ashclaw");
  assert.equal(draw(108, 60).itemCode, "FANG_CHARM");
  assert.equal(draw(109, 294).species, "emberhorn");
  assert.equal(draw(999, 295).itemCode, "VITAL_SEED");
});

test("the tenth pull keeps the 5-star chance and can award gear; the 80th always awards a dragon", () => {
  assert.equal(draw(8, 0, 9, 78).stars, 5);
  assert.equal(draw(999, 99, 9, 78).itemCode, "FANG_CHARM");
  assert.equal(draw(999, 0, 9, 79).species, "auralis");
  assert.equal(draw(999, 0, 9, 49, 50).species, "auralis");
  assert.equal(draw(999, 0, 0, 49).stars, 3);
});

test("a 5-star item on pull 79 preserves the dragon guarantee on pull 80", () => {
  const gear = draw(8, 8, 9, 78);
  assert.equal(gear.itemCode, "PRISM_RELIC");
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
