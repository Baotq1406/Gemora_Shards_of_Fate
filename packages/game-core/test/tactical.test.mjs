import test from "node:test";
import assert from "node:assert/strict";
import {
  combatStats,
  createLesson,
  switchHero,
  useSkill,
} from "../src/index.ts";
import { createStoryBattle, OPENING } from "../src/campaign/opening.ts";

const foe = { ...OPENING[0], element: "fire", speed: 90, atk: 100 };
const party = ["emberhorn", "coralfin", "gem"];
const bonus = {
  atkFlat: 20,
  hpFlat: 160,
  speedFlat: 12,
  critRateBp: 500,
  critDamageBp: 2500,
  dodgeRateBp: 300,
};

test("equipment totals and initiative use the opening lead; equal SPD replays deterministically", () => {
  const stats = combatStats("gem", [bonus]);
  assert.deepEqual(stats, {
    atk: 135,
    maxHp: 1160,
    speed: 112,
    critRateBp: 1000,
    critDamageBp: 17500,
    dodgeRateBp: 300,
  });
  function starts(speed, builds) {
    let opponent = false;
    const state = createStoryBattle(
      { ...foe, speed },
      ["gem", "emberhorn"],
      builds,
      () => {
        opponent = true;
      },
    );
    return { opponent, state };
  }
  assert.equal(starts(103).opponent, true);
  assert.equal(starts(103, { gem: stats }).opponent, false);
  assert.deepEqual(starts(100), starts(100));
});

test("enemy cascades finish before defensive switch, then fire hits water with resistance", () => {
  const state = createStoryBattle(foe, party);
  const lesson = createLesson("attack").state;
  Object.assign(state, {
    board: lesson.board,
    nextId: lesson.nextId,
    seed: lesson.seed,
  });
  const result = switchHero(state, 1);
  assert.ok(result.ok);
  const deploy = result.frames.findIndex((f) => f.stage === "deploy");
  const attack = result.frames.findIndex((f) =>
    f.effects.some((e) => e.kind === "enemy"),
  );
  assert.ok(deploy > result.frames.findLastIndex((f) => f.stage === "fall"));
  assert.ok(attack > deploy);
  assert.ok(result.frames.slice(0, deploy).every((f) => f.state.actor === 0));
  assert.equal(result.frames[deploy].state.actor, 1);
  assert.match(result.frames[attack].effects[0].text, /Resisted/);
  assert.equal(result.state.heroes[0].hp, state.heroes[0].hp);
  assert.ok(result.state.heroes[1].hp < state.heroes[1].hp);
  assert.equal(result.state.turn, state.turn + 1);
  assert.deepEqual(switchHero(state, 1), result);
  state.heroes[1].dodgeRateBp = 10000;
  const dodge = switchHero(state, 1);
  assert.match(
    dodge.frames
      .flatMap((f) => f.effects)
      .map((e) => e.text)
      .join(" "),
    /dodged/,
  );
  assert.equal(dodge.state.heroes[1].hp, state.heroes[1].hp);
});

test("critical damage applies to offensive skills with the equipped multiplier", () => {
  const state = createStoryBattle({ ...foe, hp: 5000 }, party);
  state.heroes[0].mana = 100;
  state.heroes[0].critRateBp = 10000;
  state.heroes[0].critDamageBp = 20000;
  const hit = useSkill(state, 0).frames[0].effects[0];
  assert.equal(hit.amount, Math.floor(130 * 1.8 * 2));
  assert.match(hit.text, /Critical/);
});
