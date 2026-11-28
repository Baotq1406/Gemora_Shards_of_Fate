import assert from "node:assert/strict";
import test from "node:test";
import { ELEMENTS, elementMultiplier, createLesson, createPractice, createHero, swapTiles, useSkill, useUltimate, DEFAULT_PRACTICE } from "../src/index.ts";
import { dealDamage } from "../src/elements.ts";
import { applyOpeningMove, createOpeningBattle, winsOpening } from "../src/opening.ts";

test("all 36 directed matchups, including mutual light/dark and both neutral directions", () => {
  const strong = ["fire/nature", "nature/water", "water/fire", "light/dark", "dark/light"];
  const weak = ["nature/fire", "water/nature", "fire/water"];
  for (const a of ELEMENTS) for (const b of ELEMENTS) {
    const pair = a + "/" + b;
    assert.equal(elementMultiplier(a, b), strong.includes(pair) ? 1.25 : weak.includes(pair) ? 0.8 : 1, pair);
  }
});
test("resolve each target separately, round once after DEF, then consume its shield", () => {
  const targets = ["nature", "water", "normal"].map(element => ({ element, def: 10, guard: 30, hp: 300 }));
  assert.deepEqual(targets.map(t => dealDamage(117, "fire", t).amount), [102, 55, 76]);
  assert.deepEqual(targets.map(t => t.guard), [0, 0, 0]);
});
test("sword, skill and Ultimate use actor affinity; retaliation checks the reverse direction", () => {
  const { state, move } = createLesson("attack");
  state.heroes[0].element = "light";
  state.enemies = [{ name:"Shade", element:"dark", hp:2000, maxHp:2000, atk:100, def:0 }];
  state.heroes[0].guard = 30;
  const turn = swapTiles(state, ...move);
  const effects = turn.frames.flatMap(f => f.effects);
  assert.equal(effects.find(e => e.kind === "attack").amount, 162);
  assert.equal(effects.find(e => e.kind === "enemy").amount, 95);
  assert.equal(effects.find(e => e.kind === "enemy").blocked, 30);
  state.heroes[0].mana = 100;
  state.rage = 100;
  assert.equal(useSkill(state, 0).frames[0].effects[0].amount, 292);
  assert.equal(useUltimate(state, 0).frames[0].effects[0].amount, 585);
});
test("Gem has a neutral offensive kit and Leafwing shields consistently against all targets", () => {
  for (const targetElement of ELEMENTS) {
    const setup = { ...DEFAULT_PRACTICE, targetElement };
    const gem = createPractice(1, { ...setup, pets:["normal"] });
    assert.equal(useSkill(gem, 0).frames[0].effects[0].amount, 184);
    const leaf = createPractice(1, { ...setup, pets:["nature"] });
    assert.equal(useSkill(leaf, 0).state.heroes[0].guard, 144);
  }
  assert.equal(createHero("gem").element, "normal");
});
test("opening uses only equipped species and validates the move log", () => {
  const first = createOpeningBattle(1, ["gem"]);
  assert.deepEqual(first.heroes.map(h => h.species), ["gem"]);
  assert.equal(first.enemies[0].immortal, undefined);
  assert.equal(createOpeningBattle(2, ["gem","leafwing"]).enemies[0].element, "water");
  for (const invalid of [[], {}, [["swap", 0, 48]], [["switch", 99]], [["bogus"]], Array(161).fill(["skill"])]) {
    assert.equal(winsOpening(1, ["gem"], invalid), false);
  }
});
test("a timed-out turn replays in a victory proof and never advances practice", () => {
  const proof = [["timeout"],["swap",6,13],["swap",32,33],["swap",21,28],["swap",14,21],["swap",12,13],["swap",17,24],["skill"]];
  assert.equal(winsOpening(1, ["gem"], proof), true);
  const practice = createPractice(1);
  assert.equal(applyOpeningMove(practice, ["timeout"]).ok, false);
  const state = createOpeningBattle(1, ["gem"]);
  state.switchCooldown = 2;
  const next = applyOpeningMove(state, ["timeout"]).state;
  assert.equal(next.switchCooldown, 2);
  assert.equal(next.turn,state.turn+1);
  assert.notDeepEqual(next.board,state.board);
});
