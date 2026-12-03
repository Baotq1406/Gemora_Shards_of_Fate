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
  createHero,
  expireTurn,
} from "../src/index.ts";
const practice = (extra = {}) =>
  createPractice(17011, { ...structuredClone(DEFAULT_PRACTICE), ...extra });

test("Gem's regular skill grants 50 persistent shield and one +35% attack, without direct damage", () => {
  const state = practice({ pets: ["normal", "nature"], mana: 100 });
  const saved = structuredClone(state);
  const cast = useSkill(state, 0);
  assert.equal(cast.ok, true);
  const hero = cast.state.heroes[0];
  assert.equal(hero.guard, 50);
  assert.equal(hero.persistentGuard, 50);
  assert.equal(hero.nextAttackMultiplier, 1.35);
  assert.equal(hero.mana, 60);
  assert.equal(hero.usedSkill, true);
  assert.equal(cast.state.heroes[1].guard, 0);
  assert.equal(cast.state.practice.metrics.damage, 0);
  assert.equal(cast.state.practice.metrics.shield, 50);
  assert.equal(cast.state.practice.metrics.casts, 1);
  assert.equal(cast.state.turn, state.turn);
  assert.equal(useSkill(cast.state, 0).ok, false);
  assert.deepEqual(state, saved);

  const lesson = createLesson("attack");
  Object.assign(cast.state, { board: lesson.state.board, seed: lesson.state.seed, nextId: lesson.state.nextId });
  const hit = swapTiles(cast.state, ...lesson.move);
  assert.equal(hit.frames.flatMap(f => f.effects).find(e => e.kind === "attack").amount, 155);
  assert.equal(hit.state.heroes[0].nextAttackMultiplier, undefined);
  assert.equal(hit.state.heroes[0].guard, 50);
});

test("recasting Gem's ward refills only its missing shield and refreshes rather than stacks the attack charge", () => {
  const lesson = createLesson("mana");
  let state = practice({ pets: ["normal"], mana: 100 });
  state.heroes[0].guard = 90; // Temporary shield keeps its separate lifecycle.
  state = useSkill(state, 0).state;
  assert.equal(state.heroes[0].guard, 140);
  Object.assign(state, { board: lesson.state.board, seed: lesson.state.seed, nextId: lesson.state.nextId });
  state = swapTiles(state, ...lesson.move).state;
  assert.equal(state.heroes[0].guard, 50);
  const recast = useSkill(state, 0);
  assert.equal(recast.ok, true);
  assert.equal(recast.state.heroes[0].guard, 50);
  assert.equal(recast.state.heroes[0].nextAttackMultiplier, 1.35);
  assert.equal(recast.state.practice.metrics.shield, 50);

  // Receiving damage then casting again restores to 50, never 50 + remainder.
  const battle = createBattle(17011);
  battle.heroes = [createHero("gem")];
  battle.heroes[0].mana = 100;
  battle.enemies = [{ name: "Attacker", element: "normal", hp: 1000, maxHp: 1000, atk: 15, def: 0 }];
  const damaged = expireTurn(useSkill(battle, 0).state);
  assert.equal(damaged.state.heroes[0].guard, 35);
  assert.equal(damaged.state.heroes[0].persistentGuard, 35);
  assert.equal(damaged.state.heroes[0].hp, 1000);
  const refreshed = useSkill(damaged.state, 0);
  assert.equal(refreshed.frames[0].effects[0].amount, 15);
  assert.equal(refreshed.state.heroes[0].guard, 50);
  assert.equal(refreshed.state.heroes[0].nextAttackMultiplier, 1.35);
  const secondHit = expireTurn(damaged.state);
  assert.equal(secondHit.state.heroes[0].guard, 20);
  const thirdHit = expireTurn(secondHit.state);
  assert.equal(thirdHit.state.heroes[0].guard, 5);
  const depleted = expireTurn(thirdHit.state);
  assert.equal(depleted.state.heroes[0].guard, 0);
  assert.equal(depleted.state.heroes[0].persistentGuard, 0);
  assert.equal(depleted.state.heroes[0].hp, 990);
});

test("only temporary guard expires; pet-owned guard and attack charge survive timeout and switching", () => {
  const state = createBattle(17011);
  state.heroes = [createHero("gem"), createHero("leafwing")];
  state.enemies = [{ name: "Passive", element: "normal", hp: 1000, maxHp: 1000, atk: 0, def: 0 }];
  Object.assign(state.heroes[0], { guard: 80, persistentGuard: 50, nextAttackMultiplier: 2 });
  state.heroes[1].guard = 100;
  const saved = structuredClone(state);
  const timeout = expireTurn(state);
  assert.equal(timeout.ok, true);
  assert.equal(timeout.state.heroes[0].guard, 50);
  assert.equal(timeout.state.heroes[1].guard, 0);
  assert.equal(timeout.state.heroes[0].nextAttackMultiplier, 2);
  assert.deepEqual(timeout.frames.at(-1).effects.map(e => e.amount), [30, 100]);
  const switched = switchHero(timeout.state, 1);
  const afterTurn = expireTurn(switched.state);
  assert.equal(afterTurn.state.heroes[0].guard, 50);
  assert.equal(afterTurn.state.heroes[0].persistentGuard, 50);
  assert.equal(afterTurn.state.heroes[0].nextAttackMultiplier, 2);
  assert.deepEqual(state, saved);
});

test("attack charge applies once to the complete sword payout and is preserved by non-attack moves", () => {
  for (const kind of ["attack", "mana"]) {
    const { state, move } = createLesson(kind);
    state.heroes = [createHero("gem")];
    state.enemies = [{ name: "Passive", element: "normal", hp: 10000, maxHp: 10000, atk: 0, def: 0 }];
    const plain = swapTiles(state, ...move);
    state.heroes[0].nextAttackMultiplier = 2;
    const charged = swapTiles(state, ...move);
    const attacks = result => result.frames.flatMap(f => f.effects).filter(e => e.kind === "attack");
    if (kind === "attack") {
      assert.equal(attacks(charged).length, 1);
      assert.equal(attacks(charged)[0].amount, attacks(plain)[0].amount * 2);
      assert.equal(charged.state.heroes[0].nextAttackMultiplier, undefined);
      // Replay the same sword collection on the next turn: no second bonus.
      const next = { ...charged.state, board: state.board, seed: state.seed, nextId: state.nextId };
      assert.equal(attacks(swapTiles(next, ...move))[0].amount, attacks(plain)[0].amount);
    } else {
      assert.equal(attacks(charged).length, 0);
      assert.equal(charged.state.heroes[0].nextAttackMultiplier, 2);
    }
  }
});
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
