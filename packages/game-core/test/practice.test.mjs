import test from "node:test";
import assert from "node:assert/strict";
import {
  createPractice,
  DEFAULT_PRACTICE,
  createLesson,
  swapTiles,
  useSkill,
  legalMoves,
} from "../src/index.ts";
const options = (extra = {}) => ({
  ...structuredClone(DEFAULT_PRACTICE),
  ...extra,
});
function lesson(kind, extra = {}) {
  const sample = createLesson(kind),
    state = createPractice(7021, options(extra));
  Object.assign(state, {
    board: sample.state.board,
    seed: sample.state.seed,
    nextId: sample.state.nextId,
  });
  return { state, move: sample.move };
}
test("practice uses straw targets, no retaliation and no 20-turn limit", () => {
  let state = createPractice(712);
  assert.equal(state.enemies.length, 1);
  assert.equal(state.enemies[0].atk, 0);
  for (let i = 0; i < 30; i++) {
    const previous = structuredClone(state),
      r = swapTiles(state, ...legalMoves(state.board)[0]);
    assert.equal(r.ok, true);
    assert.equal(r.state.status, "active");
    assert.ok(r.state.heroes.every((h, n) => h.hp >= previous.heroes[n].hp));
    assert.equal(r.state.practice.metrics.completedTurns, i + 1);
    state = r.state;
  }
  assert.equal(state.turn, 31);
});
test("practice supports a single pet or reordered team and uses their actual skill", () => {
  const state = createPractice(
    2,
    options({ pets: ["nature", "water"], hpPercent: 50, mana: 100 }),
  );
  assert.deepEqual(
    state.heroes.map((h) => h.name),
    ["Leafwing", "Coralfin"],
  );
  assert.equal(state.heroes[0].hp, 600);
  const r = useSkill(state, 0);
  assert.equal(r.ok, true);
  assert.equal(r.state.heroes[0].guard, 144);
  assert.equal(r.state.heroes[1].guard, 127);
  assert.equal(r.state.practice.metrics.shield, 271);
  assert.equal(r.state.practice.metrics.casts, 1);
  assert.equal(state.practice.metrics.casts, 0);
  const single = createPractice(3, options({ pets: ["water"] }));
  assert.equal(single.heroes.length, 1);
});
test("armored dummy DEF reduces measured damage; damage is actual received damage", () => {
  const easy = useSkill(createPractice(1), 0),
    hard = useSkill(createPractice(1, options({ tier: "armored" })), 0);
  assert.equal(easy.state.practice.metrics.damage, 234);
  assert.equal(hard.state.practice.metrics.damage, 146);
  assert.equal(easy.state.practice.metrics.turnDamage, 234);
});
test("immortal dummy takes full measured damage without losing HP or triggering victory", () => {
  const state = createPractice(1);
  state.enemies[0].hp = 1;
  const r = useSkill(state, 0);
  assert.equal(r.state.status, "active");
  assert.equal(r.state.enemies[0].hp, 1);
  assert.equal(r.state.enemies[0].immortal, true);
  assert.equal(r.state.practice.metrics.damage, 234);
  assert.ok(r.frames.every((f) => f.state.enemies[0].hp === 1));
});
test("training measures healing and shield generation while dummies remain passive", () => {
  const healer = createPractice(1, options({ pets: ["water"], hpPercent: 50 }));
  const healed = useSkill(healer, 0);
  assert.equal(healed.state.practice.metrics.healing, 127);
  const { state, move } = lesson("guard", { count: 2 });
  const r = swapTiles(state, ...move);
  const totals = r.frames.flatMap((f) => f.effects);
  assert.equal(r.state.practice.metrics.blocked, 0);
  assert.equal(
    r.state.practice.metrics.shield,
    totals.filter((e) => e.kind === "guard").reduce((n, e) => n + e.amount, 0),
  );
  assert.equal(r.state.heroes[0].hp, state.heroes[0].hp);
  assert.equal(r.state.heroes[0].guard, 0);
  assert.equal(r.state.practice.metrics.completedTurns, 1);
});
test("last-turn damage includes a pre-swap skill and resets when the next turn begins", () => {
  const { state, move } = lesson("attack");
  const cast = useSkill(state, 0),
    r = swapTiles(cast.state, ...move);
  assert.equal(
    r.state.practice.metrics.lastTurnDamage,
    r.state.practice.metrics.damage,
  );
  assert.ok(r.state.practice.metrics.damage > 234);
  assert.equal(r.state.practice.metrics.turnDamage, 0);
  assert.equal(createPractice(1).practice.metrics.damage, 0);
});
test("practice configuration rejects duplicates/empty team and invalid controls", () => {
  for (const extra of [
    { pets: [] },
    { pets: ["fire", "fire"] },
    { pets: ["dark"] },
    { count: 4 },
    { tier: "invalid" },
    { hpPercent: 0 },
    { mana: 200 },
  ])
    assert.throws(
      () => createPractice(1, options(extra)),
      /Invalid practice options/,
    );
});
test("invalid moves leave metrics untouched and dummies cannot retaliate even with stale attack data", () => {
  const { state, move } = lesson("mana", { pets: ["fire"] });
  assert.equal(swapTiles(state, 6, 7).ok, false);
  assert.equal(state.practice.metrics.completedTurns, 0);
  state.heroes[0].hp = 1;
  state.enemies[0].atk = 99999;
  const r = swapTiles(state, ...move);
  assert.equal(r.state.status, "active");
  assert.equal(r.state.heroes[0].hp, 1);
  assert.ok(r.frames.every((f) => f.effects.every((e) => e.kind !== "enemy")));
});
