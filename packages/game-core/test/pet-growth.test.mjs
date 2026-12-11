import assert from "node:assert/strict";
import test from "node:test";
import {
  ascendPet,
  berryQuote,
  combatStats,
  enhancedBonus,
  equipmentCatalog,
  maxPetLevel,
} from "../src/index.ts";
import { petCatalog } from "../src/catalog.ts";
import {
  createOpeningBattle,
  createStoryBattle,
  OPENING,
} from "../src/opening.ts";

test("every species gains all six stats on each level up through 60", () => {
  const statKeys = ["maxHp", "atk", "speed", "critRateBp", "critDamageBp", "dodgeRateBp"];
  const maxima = {
    gem: [2209, 284, 105.9, 1090, 16475, 295],
    emberhorn: [2091, 333, 109.9, 1208, 16888, 236],
    coralfin: [2435, 220, 102.9, 854, 15944, 413],
    leafwing: [2828, 212, 95.9, 795, 15885, 236],
    glimwing: [2150, 199, 129.7, 854, 15944, 590],
    ashclaw: [3025, 243, 93.9, 913, 16180, 118],
    frostshell: [3111, 220, 91.9, 854, 16062, 118],
    thornpaw: [2474, 288, 103.9, 1249, 16534, 354],
    duskfox: [1910, 335, 121.8, 1626, 17006, 531],
    auralis: [2803, 225, 111.8, 854, 16062, 354],
    noctyra: [1842, 340, 126.8, 1967, 17388, 472],
  };
  assert.deepEqual(Object.keys(petCatalog).sort(), Object.keys(maxima).sort());
  for (const [species, max] of Object.entries(maxima)) {
    let previous = combatStats(species);
    for (let level = 2; level <= maxPetLevel; level++) {
      const current = combatStats(species, [], level);
      for (const key of statKeys) {
        assert.ok(current[key] > previous[key], `${species} Lv. ${level} ${key}`);
      }
      previous = current;
    }
    assert.deepEqual(statKeys.map((key) => previous[key]), max, species);
    assert.deepEqual(combatStats(species, [], 61), previous);
  }
  assert.deepEqual(
    [1, 2, 3, 4, 5, 30, 40, 50].map((level) => combatStats("emberhorn", [], level).atk),
    [130, 133, 136, 140, 143, 229, 264, 298],
  );
});

test("enhanced gear adds flat bonuses, and PvE honors previously issued builds", () => {
  const gear = equipmentCatalog
    .filter((item) => item.set?.code === "ECLIPSE_REGENT")
    .map((item) => enhancedBonus(item.bonus, 9));
  const noctyra = combatStats("noctyra", gear, 60);
  assert.deepEqual(
    [noctyra.maxHp, noctyra.atk, noctyra.speed],
    [2194, 406, 132.8],
  );
  assert.deepEqual(
    [noctyra.critRateBp, noctyra.critDamageBp, noctyra.dodgeRateBp],
    [3107, 20428, 472],
  );
  const oldBuild = {
    maxHp: 2310, atk: 237, speed: 102.9,
    critRateBp: 1090, critDamageBp: 16475, dodgeRateBp: 354,
  };
  const battle = createOpeningBattle(1, ["coralfin"], { coralfin: oldBuild });
  assert.equal(battle.heroes[0].hp, oldBuild.maxHp);
  for (const [stat, value] of Object.entries(oldBuild))
    assert.equal(battle.heroes[0][stat], value);
});

test("fractional speed from levels is used for PvE initiative", () => {
  // Isolate the 99.9/100.1 boundary from changes to the campaign stat curve.
  const encounter = { ...OPENING[3], speed: 100 };
  for (const [level, enemyOpens] of [
    [30, true],
    [32, false],
  ]) {
    let opened = false;
    createStoryBattle(
      encounter,
      ["coralfin"],
      { coralfin: combatStats("coralfin", [], level) },
      () => {
        opened = true;
      },
    );
    assert.equal(opened, enemyOpens);
  }
});

test("Glimwing catches Noctyra at 31 and surpasses it at 32", () => {
  const speedLead = (level) => Math.round(
    (combatStats("glimwing", [], level).speed - combatStats("noctyra", [], level).speed) * 10,
  );
  assert.deepEqual([30, 31, 32].map(speedLead), [-1, 0, 1]);
});

test("ascension applies held EXP and the final level rejects extra berries", () => {
  assert.deepEqual(ascendPet({ level: 30, cap: 30, exp: 3000 }), {
    level: 31,
    cap: 40,
    exp: 0,
  });
  const quote = berryQuote({ level: 59, cap: 60, exp: 0 }, [0, 0, 3]);
  assert.equal(quote.allowed, true);
  assert.equal(quote.excess, 100);
  assert.deepEqual(quote.after, { level: 60, cap: 60, exp: 0 });
  assert.equal(berryQuote(quote.after, [1, 0, 0]).allowed, false);
  assert.throws(() => ascendPet(quote.after));
});
