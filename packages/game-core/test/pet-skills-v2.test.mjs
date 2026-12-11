import assert from "node:assert/strict";
import test from "node:test";
import {
  createPractice, createLesson, DEFAULT_PRACTICE, expireTurn, inspectEnemyMoves,
  legalMoves, PET_SKILL_DESIGN, PET_SKILL_RULES, swapTiles, switchHero, useSkill,
  useUltimate,
} from "../src/index.ts";
import { manaFromGems } from "../src/combat/status-effects.ts";
import { createOpeningBattle, replayOpeningVictory } from "../src/campaign/opening.ts";

function arena(pets, count = 1) {
  const state = createPractice(1, {
    ...DEFAULT_PRACTICE, pets, count, sparring: true, mana: 100, hpPercent: 100,
    switchCooldown: false,
  });
  state.rage = 100;
  for (const pet of state.heroes) Object.assign(pet, { atk: 100, hp: 1000, maxHp: 1000 });
  for (const pet of state.enemies) Object.assign(pet, { atk: 0, hp: 1000, maxHp: 1000, def: 0 });
  return state;
}

function advance(state, kind = "mana") {
  const { state: lesson, move } = createLesson(kind);
  const out = swapTiles({ ...state, board: lesson.board, seed: lesson.seed, nextId: lesson.nextId }, ...move);
  assert.equal(out.ok, true);
  return out.state;
}
const normal = state => useSkill(state, state.actor).state;
const ultimate = state => useUltimate(state).state;

test("all 11 species expose and can cast exactly two skills", () => {
  assert.equal(Object.keys(PET_SKILL_DESIGN).length, 11);
  for (const pet of Object.keys(PET_SKILL_DESIGN)) {
    const state = arena([pet]);
    assert.equal(state.rules, PET_SKILL_RULES);
    const normal = useSkill(state, 0);
    const ult = useUltimate(state);
    assert.equal(normal.ok, true, pet);
    assert.equal(ult.ok, true, pet);
    assert.equal(normal.state.heroes[0].mana, 60);
    assert.equal(ult.state.rage, 0);
    assert.equal(state.heroes[0].mana, 100);
  }
  const team = arena(["emberhorn", "ashclaw"]);
  assert.deepEqual(team.heroes.map(x => x.species), ["emberhorn", "ashclaw"]);
  assert.throws(() => arena(["gem", "normal"]));
});

test("Leafwing keeps its own strongest shield through casts and turns", () => {
  let state = ultimate(arena(["leafwing", "gem"]));
  assert.equal(state.heroes[1].guard, 240);
  state = normal(state);
  assert.equal(state.heroes[1].guard, 240);
  state = advance(state);
  assert.equal(state.heroes[1].guard, 240);
  state = switchHero(state, 1).state;
  assert.equal(state.heroes[1].guard, 240);
  state = normal(state);
  assert.equal(state.heroes[1].guard, 290);
  assert.deepEqual(state.heroes[1].shields.map(s => s.amount), [240, 50]);
});

test("Glimwing gives Mana only to live allies and Aurora heals its caster", () => {
  const setup = arena(["glimwing", "noctyra", "gem"]);
  setup.heroes[0].hp = 800;
  setup.heroes[1].mana = 92;
  setup.heroes[2].mana = 30;
  const relayed = normal(setup);
  assert.deepEqual(relayed.heroes.map(p => p.mana), [60, 100, 42]);
  const restored = ultimate(relayed);
  assert.deepEqual(restored.heroes.map(p => p.mana), [60, 100, 66]);
  assert.equal(restored.heroes[0].hp, 880);
  setup.heroes[1].hp = 0;
  assert.equal(ultimate(setup).heroes[1].mana, 92);
});

test("Ashclaw reflects HP loss even after partial shielding, and field clocks tick by phase", () => {
  const state = arena(["ashclaw", "emberhorn"]);
  state.heroes[0].guard = 50;
  state.enemies[0].atk = 200;
  const armored = advance(normal(state));
  assert.equal(armored.heroes[0].hp, 900);
  assert.equal(armored.enemies[0].hp, 985);
  assert.equal(armored.heroes[0].armor.remaining, 3);
  const burning = ultimate(state);
  assert.equal(burning.field.remaining, 5);
  const fiery = normal(switchHero(burning, 1).state);
  assert.equal(fiery.enemies[0].hp, 775);
  const afterRound = advance(fiery);
  assert.equal(afterRound.field.remaining, 4);
  assert.equal(advance(advance(afterRound)).field, undefined);
});

test("reflection can win during retaliation, including on the last round", () => {
  const state = arena(["ashclaw"]);
  state.enemies[0].hp = 10;
  state.enemies[0].atk = 200;
  delete state.practice;
  state.turn = 20;
  const out = expireTurn(normal(state));
  assert.equal(out.state.status, "won");
  assert.equal(out.state.enemies[0].hp, 0);
});

test("Frostshell applies Chill on shield break and never downgrades Deep Chill", () => {
  const state = arena(["frostshell"]);
  state.enemies[0].atk = 250;
  const shielded = normal(state);
  const chipped = advance(shielded);
  assert.equal(chipped.heroes[0].guard, 0);
  assert.equal(chipped.heroes[0].hp, 950);
  assert.equal(chipped.enemies[0].chill.remaining, 2);
  assert.equal(manaFromGems(chipped.enemies[0], 3), 14);
  const deep = advance(ultimate(shielded));
  assert.equal(deep.enemies[0].chill.reduction, 35);
  assert.equal(manaFromGems(deep.enemies[0], 3), 11);
});

test("Thornpaw Seed snapshots ATK, detonates for an allied hit and drains actual HP separately", () => {
  const thorn = arena(["thornpaw", "emberhorn"]);
  const marked = normal(thorn);
  assert.equal(marked.enemies[0].hp, 880);
  marked.heroes[0].atk = 200;
  const popped = normal(switchHero(marked, 1).state);
  assert.equal(popped.enemies[0].hp, 620);
  assert.equal(popped.enemies[0].briar, undefined);
  marked.heroes[0].atk = 100;
  marked.heroes[0].hp = 500;
  marked.enemies[0].guard = 80;
  assert.equal(ultimate(marked).heroes[0].hp, 560);
  marked.enemies[0].hp = 30;
  assert.equal(ultimate(marked).heroes[0].hp, 512);
});

test("Duskfox checks strict thresholds and honors immunity", () => {
  for (const [hp, damage] of [[400, 145], [399, 210]]) {
    const state = arena(["duskfox"]);
    state.enemies[0].hp = hp;
    assert.equal(normal(state).enemies[0].hp, hp - damage);
  }
  for (const [hp, immune, remaining] of [[339, false, 0], [340, false, 50], [339, true, 49]]) {
    const state = arena(["duskfox"]);
    Object.assign(state.enemies[0], { hp, executeImmune: immune });
    assert.equal(ultimate(state).enemies[0].hp, remaining);
  }
  const state = arena(["duskfox"]);
  Object.assign(state.enemies[0], { hp: 30, guard: 300 });
  assert.equal(ultimate(state).enemies[0].hp, 30);
});

test("Auralis heals and shields the same ally and replaces Burning Field", () => {
  const state = arena(["auralis", "ashclaw", "gem"]);
  state.heroes[1].hp = 300;
  Object.assign(state.heroes[2], { hp: 200, maxHp: 500 });
  const cast = normal(state);
  assert.equal(cast.heroes[1].hp, 440);
  assert.equal(cast.heroes[1].guard, 100);
  assert.equal(cast.heroes[2].guard, 0);
  state.field = { kind: "burning", side: "enemy", remaining: 3, applied: 0 };
  assert.equal(ultimate(state).field.kind, "radiant");
  state.heroes[0].hp = 400;
  state.heroes[1].hp = 400;
  assert.equal(normal(state).heroes[0].hp, 540);
});

test("Noctyra keeps a separate mark and bonus, bypasses 30% of shield, and executes at 12%", () => {
  const initial = normal(arena(["noctyra", "gem"]));
  assert.equal(initial.enemies[0].hp, 865);
  Object.assign(initial.enemies[0], { hp: 250, maxHp: 500, guard: 100, executeImmune: true });
  const pierced = ultimate(initial);
  assert.equal(pierced.enemies[0].hp, 45);
  assert.equal(pierced.enemies[0].guard, 30);
  assert.equal(pierced.enemies[0].lunar, undefined);
  const sword = advance(initial, "attack");
  assert.equal(sword.enemies[0].lunar.bonus, false);
  for (const [hp, expected] of [[340, 0], [341, 121]]) {
    const state = arena(["noctyra"]);
    state.enemies[0].hp = hp;
    assert.equal(ultimate(state).enemies[0].hp, expected);
  }
});

test("V2.1 AI copies status layers and replay uses the issued rules", () => {
  const builds = { ashclaw: { ...arena(["ashclaw"]).heroes[0], atk: 1000 } };
  // Only pass the combat build fields normally serialized into a battle ticket.
  const { atk, maxHp, speed, critRateBp, critDamageBp, dodgeRateBp } = builds.ashclaw;
  builds.ashclaw = { atk, maxHp, speed, critRateBp, critDamageBp, dodgeRateBp };
  let state = createOpeningBattle(1, ["ashclaw"], builds, 912, PET_SKILL_RULES);
  const moves = [];
  for (let i = 0; i < 20 && state.status === "active"; i++) {
    const saved = structuredClone(state);
    inspectEnemyMoves(state, "C");
    assert.deepEqual(state, saved);
    const move = legalMoves(state.board)[0];
    state = swapTiles(state, ...move).state;
    moves.push(["swap", ...move]);
  }
  assert.equal(state.status, "won");
  assert.deepEqual(replayOpeningVictory(1, ["ashclaw"], moves, builds, 912, PET_SKILL_RULES), state);

  const legacy = createOpeningBattle(1, ["leafwing"], undefined, 912, 2);
  legacy.rage = 100;
  const ward = ultimate(legacy);
  assert.equal(ward.heroes[0].persistentGuard, undefined);
  assert.equal(ward.heroes[0].guard, Math.floor(ward.heroes[0].maxHp * 0.24));
});
