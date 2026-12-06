import test from "node:test";
import assert from "node:assert/strict";
import { rollWoodsReward, victoryStars } from "../src/opening.ts";

function draws(...values) {
  return (limit) => {
    const value = values.shift();
    assert.ok(Number.isInteger(value) && value >= 0 && value < limit);
    return value;
  };
}

test("stars award survival and half of team HP independently", () => {
  const stars = (...hps) => victoryStars({ heroes: hps.map(hp => ({ hp, maxHp: 100 })) });
  assert.equal(stars(50), 3);
  assert.equal(stars(49), 2);
  assert.equal(stars(100, 0), 2);
  assert.equal(stars(99, 0), 1);
});

test("stage one tickets and the remaining star milestones pay once", () => {
  assert.deepEqual(rollWoodsReward(1, 1, undefined, draws()).prizes, [{ kind: "ticket", quantity: 10 }]);
  assert.deepEqual(rollWoodsReward(1, 3, { rewardedStars: 0 }, draws()).prizes, []);
  const eggs = (stars, progress) => rollWoodsReward(4, stars, progress, draws(99))
    .prizes.find(p => p.kind === "egg")?.quantity ?? 0;
  assert.equal(eggs(1), 3);
  assert.equal(eggs(3, { rewardedStars: 1 }), 6);
  assert.equal(eggs(2, { rewardedStars: 3 }), 0);
  assert.equal(eggs(3), 9);
});

test("both forest chest rates stop at 10% and contents honor their boundaries", () => {
  const chest9 = (...rolls) => rollWoodsReward(9, 3, undefined, draws(99, ...rolls)).prizes.find(p => p.chest);
  assert.equal(chest9(10), undefined);
  assert.deepEqual(chest9(9, 39, 0), { kind: "berry", quantity: 3, chest: "forest" });
  assert.deepEqual(chest9(0, 0, 2), { kind: "berry", quantity: 5, chest: "forest" });
  assert.deepEqual(chest9(9, 40, 0), { kind: "gold", quantity: 40, chest: "forest" });
  assert.deepEqual(chest9(9, 59, 20), { kind: "gold", quantity: 60, chest: "forest" });
  assert.deepEqual(chest9(9, 60), { kind: "scale", quantity: 1, chest: "forest" });
  const chests10 = (progress, ...rolls) => rollWoodsReward(10, 1, progress, draws(99, ...rolls)).prizes.filter(p => p.chest);
  assert.deepEqual(chests10(undefined, 10, 0), [{ kind: "egg", quantity: 5, chest: "eggs" }]);
  assert.deepEqual(chests10(undefined, 9, 60, 5), [
    { kind: "scale", quantity: 1, chest: "forest" }, { kind: "egg", quantity: 10, chest: "eggs" },
  ]);
  const cleared = { rewardedStars: 0 };
  assert.deepEqual(chests10(cleared, 10, 3), []);
  assert.deepEqual(chests10(cleared, 10, 2, 0), [{ kind: "egg", quantity: 1, chest: "eggs" }]);
  assert.deepEqual(chests10(cleared, 10, 0, 2), [{ kind: "egg", quantity: 3, chest: "eggs" }]);
});
