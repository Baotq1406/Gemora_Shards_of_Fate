import test from "node:test";
import assert from "node:assert/strict";
import {
  createPractice,
  createBattle,
  DEFAULT_PRACTICE,
  createLesson,
  legalMoves,
  swapTiles,
  useSkill,
  useUltimate,
  switchHero,
  setPracticeSwitchCooldown,
} from "../src/index.ts";
const practice = (extra = {}) =>
  createPractice(17011, { ...structuredClone(DEFAULT_PRACTICE), ...extra });
test("Ultimate requires full Rage and a living active pet; rejection cannot mutate state", () => {
  const state = practice();
  state.rage = 99;
  const saved = structuredClone(state);
  assert.equal(useUltimate(state).ok, false);
  assert.deepEqual(state, saved);
  state.rage = 100;
  assert.equal(useSkill(state, 1).ok, false);
  assert.equal(useUltimate(state, 1).ok, false);
  state.heroes[0].hp = 0;
  assert.equal(useUltimate(state).ok, false);
  state.heroes[0].hp = 750;
  state.status = "won";
  assert.equal(useUltimate(state).ok, false);
});
test("Inferno Roar costs exactly 100 Rage, no mana, and deals twice the normal skill damage after DEF", () => {
  const state = practice({ tier: "armored" });
  const regular = useSkill(state, 0);
  state.rage = 100;
  state.heroes[0].mana = 0;
  state.heroes[0].usedSkill = true;
  const saved = structuredClone(state),
    result = useUltimate(state);
  assert.equal(result.ok, true);
  assert.equal(result.state.rage, 0);
  assert.equal(result.state.heroes[0].mana, 0);
  assert.equal(result.state.heroes[0].usedSkill, true);
  assert.equal(result.frames[0].effects[0].amount, 292);
  assert.equal(
    result.state.practice.metrics.damage,
    regular.state.practice.metrics.damage * 2,
  );
  assert.equal(result.frames[0].ultimate, true);
  assert.equal(result.state.enemies[0].hp, 1);
  assert.equal(result.state.status, "active");
  assert.equal(useUltimate(result.state).ok, false);
  assert.deepEqual(state, saved);
});
test("support Ultimates heal or shield for 24% max HP with existing caps; regular skills remain usable", () => {
  for (const pet of ["water", "nature"]) {
    const state = practice({ pets: [pet], hpPercent: 50, mana: 100 });
    state.rage = 100;
    const r = useUltimate(state),
      hero = r.state.heroes[0];
    assert.equal(r.ok, true);
    assert.equal(hero.mana, 100);
    assert.equal(hero.usedSkill, false);
    const field = pet === "water" ? "hp" : "guard";
    assert.equal(
      hero[field] - state.heroes[0][field],
      Math.floor(hero.maxHp * 0.24),
    );
    assert.equal(useSkill(r.state, 0).ok, true);
    const capped = structuredClone(state);
    capped.heroes[0][field] =
      pet === "water"
        ? capped.heroes[0].maxHp - 1
        : Math.floor(capped.heroes[0].maxHp * 0.3) - 1;
    assert.equal(useUltimate(capped).frames[0].effects[0].amount, 1);
  }
});
test("switch locks the whole party until three completed valid turns; casts and failed swaps do not tick", () => {
  let state = practice();
  const saved = structuredClone(state);
  const first = switchHero(state, 1);
  assert.equal(first.ok, true);
  assert.deepEqual(state, saved);
  state = first.state;
  assert.equal(state.switchCooldown, 3);
  assert.equal(state.turn, 1);
  assert.equal(switchHero(state, 0).ok, false);
  assert.equal(switchHero(state, 2).ok, false);
  state = useSkill(state, 1).state;
  assert.equal(state.switchCooldown, 3);
  state.rage = 100;
  state = useUltimate(state).state;
  assert.equal(state.switchCooldown, 3);
  assert.equal(swapTiles(state, 6, 7).ok, false);
  assert.equal(state.switchCooldown, 3);
  for (const remaining of [2, 1, 0]) {
    state = swapTiles(state, ...legalMoves(state.board)[0]).state;
    assert.equal(state.switchCooldown, remaining);
    assert.equal(switchHero(state, 0).ok, remaining === 0);
  }
  assert.equal(state.turn, 4);
  assert.equal(switchHero(state, 2).state.switchCooldown, 3);
});
test("one cascade-filled swap ticks the switch cooldown once, not once per wave", () => {
  const sample = createLesson("prism");
  let state = practice();
  Object.assign(state, {
    board: sample.state.board,
    seed: sample.state.seed,
    nextId: sample.state.nextId,
  });
  state = switchHero(state, 1).state;
  const result = swapTiles(state, ...sample.move);
  assert.equal(result.ok, true);
  assert.equal(result.state.switchCooldown, 2);
  assert.equal(result.state.turn, 2);
});
test("practice cooldown toggle preserves the session, permits free switching, and cannot bypass skill use", () => {
  let state = useSkill(practice(), 0).state;
  state = switchHero(state, 1).state;
  const before = structuredClone(state);
  state = setPracticeSwitchCooldown(state, false);
  assert.deepEqual(state.board, before.board);
  assert.deepEqual(state.heroes, before.heroes);
  assert.equal(state.turn, before.turn);
  assert.equal(state.seed, before.seed);
  assert.equal(state.switchCooldown, 0);
  state = switchHero(state, 0).state;
  assert.equal(state.heroes[0].mana, 10);
  assert.equal(useSkill(state, 0).ok, false);
  assert.equal(switchHero(state, 2).ok, true);
  state = setPracticeSwitchCooldown(state, true);
  assert.equal(state.switchCooldown, 0);
  assert.equal(switchHero(state, 2).state.switchCooldown, 3);
  assert.throws(() => setPracticeSwitchCooldown(createBattle(), false));
  assert.throws(() => practice({ switchCooldown: "no" }));
  for (const actor of [-1, 0, 5, 1.5])
    assert.equal(switchHero(practice(), actor).ok, false);
});
