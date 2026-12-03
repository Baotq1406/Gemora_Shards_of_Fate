import assert from "node:assert/strict";
import test from "node:test";
import { drawShrineReward, resetsDragonGuarantee, shrineRules } from "../src/economy.ts";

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
