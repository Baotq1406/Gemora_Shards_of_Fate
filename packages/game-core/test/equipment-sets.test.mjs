import assert from "node:assert/strict";
import { test } from "node:test";
import {
  combatStats,
  createLesson,
  createPractice,
  DEFAULT_PRACTICE,
  equipmentCatalog,
  equipmentSetProgress,
  expireTurn,
  legalMoves,
  previewMatchMove,
  swapTiles,
  switchHero,
  useSkill,
  useUltimate,
} from "../src/index.ts";
import { createOpeningBattle, winsOpening } from "../src/opening.ts";
import { equipmentStars, salvageYield } from "../src/economy.ts";

const setCodes = (code) =>
  equipmentCatalog
    .filter((gear) => gear.set?.code === code)
    .map((gear) => gear.code);
const progress = (codes) => equipmentSetProgress(codes)[0];
const marked = (result, set) =>
  result.frames
    .flatMap((frame) => frame.effects)
    .filter((e) => e.equipmentSet === set);
function setup(species, set, options = {}) {
  const gear = equipmentCatalog.filter((item) => item.set?.code === set);
  return createPractice(7021, { ...DEFAULT_PRACTICE, ...options }, {
    [species]: {
      ...combatStats(species, gear.map((item) => item.bonus)),
      equipmentSet: progress(setCodes(set)).active,
    },
  });
}
function action(state, kind) {
  const { state: lesson, move } = createLesson(kind);
  return swapTiles(
    { ...state, board: lesson.board, seed: lesson.seed, nextId: lesson.nextId },
    ...move,
  );
}

test("39 pieces resolve rarity and salvage, with unique pieces required for a set effect", () => {
  const catalog = equipmentCatalog.filter((gear) => gear.set);
  assert.equal(catalog.length, 39);
  assert.equal(new Set(catalog.map((gear) => gear.code)).size, 39);
  for (const gear of catalog) {
    assert.equal(equipmentStars(gear.code), gear.stars);
    assert.equal(salvageYield(gear.code), { 3: 1, 4: 3, 5: 9 }[gear.stars]);
  }
  const codes = setCodes("SUNFORGE_SOVEREIGN");
  assert.equal(progress(codes).active, "SUNFORGE_SOVEREIGN");
  assert.equal(progress([codes[0], codes[0], codes[1]]).active, undefined);
  assert.equal(progress(setCodes("CINDERPATCH")).active, undefined);
  assert.equal(
    progress([...codes.slice(0, 2), setCodes("PRISM_WARDEN")[2]]).active,
    undefined,
  );
});

test("Tideguard adds one temporary shield reward and respects the cap", () => {
  const state = setup("leafwing", "TIDEGUARD", { pets: ["nature"] });
  const result = action(state, "guard");
  const effects = marked(result, "TIDEGUARD");
  assert.equal(effects.length, 1);
  assert.equal(effects[0].amount, 41);
  assert.equal(result.state.heroes[0].guard, 0);
  state.heroes[0].guard = 410;
  assert.equal(marked(action(state, "guard"), "TIDEGUARD")[0].amount, 0);
});

test("Verdant protects once per enemy phase and mitigates damage before shield absorption", () => {
  const state = setup("gem", "VERDANT_SENTINEL", {
    pets: ["normal"],
    sparring: true,
    count: 2,
    hpPercent: 50,
  });
  const hero = state.heroes[0];
  hero.guard = 40;
  for (const foe of state.enemies) foe.atk = 200;
  const result = action(state, "mana");
  const effect = marked(result, "VERDANT_SENTINEL")[0];
  assert.equal(marked(result, "VERDANT_SENTINEL").length, 1);
  assert.equal(effect.amount, 130);
  assert.equal(effect.blocked, 40);
  assert.equal(effect.equipmentAmount, 30);
  assert.equal(
    marked(action(result.state, "mana"), "VERDANT_SENTINEL").length,
    1,
  );
});

test("Honeybloom heals the weakest living ally once, including after a team skill", () => {
  const state = setup("coralfin", "HONEYBLOOM");
  state.actor = 1;
  state.heroes[0].hp = 200;
  state.heroes[2].hp = 0;
  const cast = useSkill(state, 1);
  assert.equal(marked(cast, "HONEYBLOOM")[0].amount, 40);
  assert.equal(marked(cast, "HONEYBLOOM")[0].target, 0);
  assert.equal(marked(action(cast.state, "heal"), "HONEYBLOOM").length, 0);
});

test("Frostfin checks the whole collected move even with full Mana", () => {
  const state = setup("gem", "FROSTFIN", { pets: ["normal"], mana: 100 });
  let mixed;
  for (let seed = 1; seed <= 50 && !mixed; seed++) {
    state.seed = seed;
    mixed = legalMoves(state.board).find((move) => {
      const counts = new Map(previewMatchMove(state, move, seed).collected);
      return counts.has("attack") && counts.has("mana");
    });
  }
  assert.ok(mixed);
  const result = swapTiles(state, ...mixed);
  assert.equal(marked(result, "FROSTFIN").length, 1);
  assert.ok(marked(result, "FROSTFIN")[0].equipmentAmount > 0);
});

test("Prism Warden can trigger from a healing skill and obeys the team-wide turn clock", () => {
  const state = setup("coralfin", "PRISM_WARDEN", { mana: 100 });
  state.actor = 1;
  state.heroes[0].mana = 37;
  state.heroes[2].mana = 37;
  const cast = useSkill(state, 1);
  assert.deepEqual(
    marked(cast, "PRISM_WARDEN").map((effect) => [
      effect.kind,
      effect.amount,
      effect.target,
    ]),
    [
      ["guard", 87, 1],
      ["mana", 6, 0],
    ],
  );
  const next = action(cast.state, "mana").state;
  assert.equal(marked(useSkill(next, 1), "PRISM_WARDEN").length, 0);
  next.turn = 4;
  assert.equal(marked(useSkill(next, 1), "PRISM_WARDEN").length, 2);
});

test("Eclipse triggers at exactly 40% before shields, and only once per turn", () => {
  const state = setup("emberhorn", "ECLIPSE_REGENT", { sparring: true });
  state.enemies[0].hp = 400;
  state.enemies[0].guard = 2000;
  const first = useSkill(state, 0);
  assert.equal(marked(first, "ECLIPSE_REGENT")[0].amount, 0);
  first.state.rage = 100;
  assert.equal(marked(useUltimate(first.state), "ECLIPSE_REGENT").length, 0);
});

test("Sunforge adds to Crystal Guard, persists through switching, and expires after the next turn", () => {
  const state = setup("gem", "SUNFORGE_SOVEREIGN", {
    pets: ["normal", "fire"],
    switchCooldown: false,
  });
  const cast = useSkill(state, 0).state;
  const reserve = switchHero(cast, 1).state;
  const pet = switchHero(reserve, 0).state;
  const result = action(pet, "attack");
  assert.equal(
    marked(result, "SUNFORGE_SOVEREIGN")[0].amount,
    Math.floor(167 * 1.53),
  );
  const expired = action(action(pet, "mana").state, "rage").state;
  assert.equal(expired.heroes[0].sunforgeUntil, undefined);
  assert.equal(expired.heroes[0].nextAttackMultiplier, 1.35);
});

test("a serialized set build and the same seed replay a PvE win, including timeout", () => {
  const builds = {
    gem: {
      atk: 1500,
      maxHp: 5000,
      speed: 125,
      dodgeRateBp: 0,
      critRateBp: 0,
      critDamageBp: 15000,
      equipmentSet: "SUNFORGE_SOVEREIGN",
    },
  };
  const seed = 236;
  let state = expireTurn(createOpeningBattle(1, ["gem"], builds, seed)).state;
  const moves = [["timeout"]];
  while (state.status === "active") {
    if (state.heroes[0].mana >= 40) {
      state = useSkill(state, 0).state;
      moves.push(["skill"]);
    }
    const move =
      legalMoves(state.board).find((choice) =>
        new Map(previewMatchMove(state, choice, null).collected).has("attack"),
      ) ?? legalMoves(state.board)[0];
    state = swapTiles(state, ...move).state;
    moves.push(["swap", ...move]);
  }
  assert.equal(state.status, "won");
  assert.equal(
    winsOpening(1, ["gem"], moves, JSON.parse(JSON.stringify(builds)), seed),
    true,
  );
});
