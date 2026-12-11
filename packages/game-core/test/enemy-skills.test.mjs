import test from "node:test";
import assert from "node:assert/strict";
import {
  ENEMY_SKILL_RULES,
  ENEMY_SKILLS,
  PET_SKILL_RULES,
  WOODS_BALANCE_RULES,
  enemySkillKit,
  combatStats,
  enemyIntent,
  expireTurn,
  inspectEnemyMoves,
  legalMoves,
  previewMatchMove,
  switchHero,
  useUltimate,
} from "../src/index.ts";
import {
  OPENING,
  openingEncounter,
  createOpeningBattle,
  applyOpeningMove,
  replayOpeningVictory,
} from "../src/opening.ts";

function setup(stage = 1, team = ["gem"]) {
  // Override initiative so both slow and fast foes begin at the same boundary.
  const builds = { gem: { ...combatStats("gem"), speed: 200 } };
  const state = createOpeningBattle(
    stage,
    team,
    builds,
    17011,
    ENEMY_SKILL_RULES,
  );
  Object.assign(state.enemies[0], { atk: 100, maxHp: 1000, hp: 700, mana: 40 });
  return state;
}
const casts = (out) => out.frames.filter((frame) => frame.enemySkill);
const first = (state) => casts(expireTurn(state))[0];

test("each Woods opponent telegraphs two distinct attacks and spends one resource before gem payouts", () => {
  assert.equal(new Set(OPENING.map((e) => e.kit)).size, 10);
  const names = new Set();
  for (const { stage, kit } of OPENING) {
    for (const kind of ["normal", "ultimate"]) {
      const state = setup(stage);
      const enemy = state.enemies[0];
      const skill = ENEMY_SKILLS[kit][kind];
      names.add(skill.name);
      if (kind === "ultimate") enemy.rage = 100;
      assert.ok(enemyIntent(enemy, 1).includes(skill.name));
      const saved = structuredClone(state);
      const out = expireTurn(state);
      assert.deepEqual(state, saved);
      const [frame] = casts(out);
      assert.equal(casts(out).length, 1);
      assert.equal(frame.enemySkill, kind);
      assert.ok(frame.effects[0].text.includes(skill.name));
      assert.equal(frame.effects[0].amount, skill.power);
      assert.equal(frame.state.enemies[0].mana, kind === "ultimate" ? 40 : 0);
      assert.equal(frame.state.enemies[0].rage, 0);
      assert.ok(
        out.frames.indexOf(frame) >
          out.frames.findLastIndex((f) => f.stage === "fall"),
      );
    }
  }
  assert.equal(names.size, 20);
});

test("crossing a threshold cannot cast early or multiply the current sword payout", () => {
  const state = createOpeningBattle(
    2,
    ["gem"],
    undefined,
    undefined,
    ENEMY_SKILL_RULES,
  );
  const out = expireTurn(state);
  assert.equal(casts(out).length, 0);
  assert.equal(out.state.enemies[0].mana, 54);
  assert.match(enemyIntent(out.state.enemies[0], 2), /Dew Splash/);
  const next = expireTurn(out.state);
  assert.equal(casts(next).length, 1);
  assert.equal(next.state.enemies[0].mana, 32);
  const primed = setup();
  primed.enemies[0].mana = 100;
  const projection = inspectEnemyMoves(primed, "B");
  for (const row of projection.rows) {
    const rewards = new Map(previewMatchMove(primed, row.move).collected);
    const hits = row.effects.filter((e) => e.kind === "enemy");
    assert.equal(hits[0].amount, 95);
    if (rewards.has("attack"))
      assert.equal(
        hits[1].amount,
        Math.floor((100 * rewards.get("attack")) / 3),
      );
  }
});

test("a replacement receives the announced skill, dodges prevent drain, and a shield prevents Chill", () => {
  const state = setup(5, ["gem", "leafwing"]);
  state.heroes[1].dodgeRateBp = 10000;
  const saved = structuredClone(state);
  inspectEnemyMoves(state, "C", { actor: 1 });
  assert.deepEqual(state, saved);
  const switched = switchHero(state, 1);
  const [frame] = casts(switched);
  assert.equal(frame.effects[0].target, 1);
  assert.match(frame.effects[0].text, /dodged/);
  assert.equal(frame.state.enemies[0].hp, 700);
  assert.equal(frame.state.heroes[0].hp, 1000);
  const icy = setup(6);
  icy.heroes[0].guard = 100;
  assert.equal(first(icy).state.heroes[0].chill, undefined);
  icy.heroes[0].guard = 0;
  assert.equal(first(icy).state.heroes[0].chill.remaining, 1);
  icy.enemies[0].rage = 100;
  assert.equal(first(icy).state.heroes[0].chill.remaining, 2);
});

test("heals, temporary shields, drain, wounded threshold and lethal reflection use actual combat values", () => {
  const frog = setup(2);
  frog.enemies[0].hp = 987;
  assert.equal(first(frog).state.enemies[0].hp, 1000);
  const stag = setup(4);
  stag.enemies[0].guard = 250;
  assert.equal(first(stag).state.enemies[0].guard, 100);
  const moss = setup(5);
  moss.heroes[0].guard = 60;
  assert.equal(first(moss).state.enemies[0].hp, 720);
  moss.heroes[0].armor = { applied: -1, remaining: 3, reflected: 0, phase: -1 };
  moss.enemies[0].hp = 1;
  const reflected = expireTurn(moss);
  assert.equal(reflected.state.status, "won");
  assert.equal(reflected.state.enemies[0].hp, 0);
  const acorn = setup(7);
  acorn.heroes[0].hp = 400;
  assert.equal(first(acorn).effects[0].amount, 105);
  acorn.heroes[0].hp = 399;
  assert.equal(first(acorn).effects[0].amount, 145);
});

test("KO interrupts sword payout, a forced switch cannot trigger a second cast, and killing a ready enemy cancels it", () => {
  const state = setup(8, ["gem", "leafwing", "emberhorn"]);
  state.heroes[0].hp = 1;
  const ko = expireTurn(state);
  assert.equal(ko.state.pendingEnemyIndex, 1);
  assert.equal(
    ko.frames.flatMap((f) => f.effects).filter((e) => e.kind === "enemy")
      .length,
    1,
  );
  const resume = switchHero(ko.state, 2);
  assert.ok(resume.ok);
  assert.equal(casts(resume).length, 0);
  const boss = setup(10);
  boss.enemies[0].hp = 10;
  boss.rage = 100;
  const won = useUltimate(boss);
  assert.equal(won.state.status, "won");
  assert.equal(casts(won).length, 0);
});

test("early campaign encounters retain the starter rules and tougher opponents still warn before casting", () => {
  for (const { stage } of OPENING) {
    const latest = openingEncounter(stage, WOODS_BALANCE_RULES);
    const old = openingEncounter(stage, ENEMY_SKILL_RULES);
    if (stage <= 2) assert.deepEqual(latest, old);
    assert.ok((latest.startingMana ?? 18) < 40);
    assert.ok((latest.startingRage ?? 0) < 100);
  }
  const old = openingEncounter(10, ENEMY_SKILL_RULES);
  assert.deepEqual([old.hp, old.atk, old.speed], [970, 70, 106]);
  assert.equal(
    enemySkillKit("elderbloom", ENEMY_SKILL_RULES).ultimate.power,
    230,
  );
  const state = createOpeningBattle(
    10,
    ["gem"],
    undefined,
    17011,
    WOODS_BALANCE_RULES,
  );
  const boss = state.enemies[0];
  boss.rage = 100;
  state.heroes[0].dodgeRateBp = 0;
  assert.match(enemyIntent(boss, state.turn, state.rules), /Wild Bloom/);
  const frame = first(state);
  assert.equal(frame.enemySkill, "ultimate");
  assert.equal(
    frame.effects[0].amount,
    Math.floor(
      (boss.atk * enemySkillKit("elderbloom", state.rules).ultimate.power) /
        100,
    ),
  );
  assert.equal(frame.state.enemies[0].rage, 0);
});

test("victory replay reproduces a real enemy skill and preserves the earlier stat blocks", () => {
  for (const version of [1, 2, PET_SKILL_RULES]) {
    const old = createOpeningBattle(8, ["gem"], undefined, 1, version)
      .enemies[0];
    assert.equal(old.kit, undefined);
    assert.deepEqual(
      [old.maxHp, old.atk, old.speed, old.pattern],
      [820, 65, 112, "heavy"],
    );
  }
  const builds = { gem: { ...combatStats("gem"), atk: 5000 } };
  for (const rules of [ENEMY_SKILL_RULES, WOODS_BALANCE_RULES]) {
    let state = createOpeningBattle(2, ["gem"], builds, 19073, rules);
    const moves = [];
    let castCount = 0;
    function play(move) {
      const out = applyOpeningMove(state, move);
      assert.ok(out.ok);
      castCount += casts(out).length;
      moves.push(move);
      state = out.state;
    }
    play(["timeout"]);
    play(["timeout"]);
    assert.equal(castCount, 1);
    while (state.status === "active") {
      const pairs = legalMoves(state.board);
      const pair = pairs.find((m) =>
        new Map(previewMatchMove(state, m).collected).has("attack"),
      );
      play(["swap", ...(pair ?? pairs[0])]);
    }
    assert.equal(state.status, "won");
    assert.deepEqual(
      replayOpeningVictory(2, ["gem"], moves, builds, 19073, rules),
      state,
    );
  }
});
