import {
  WOODS_BALANCE_RULES,
  combatStats,
  elementMultiplier,
  enemySkillKit,
  equipmentDefinition,
  legalMoves,
  previewMatchMove,
} from "@gemora/game-core";
import {
  OPENING,
  createOpeningBattle,
  applyOpeningMove,
  victoryStars,
} from "@gemora/game-core/opening";

const count = Number(process.argv[2] ?? 50);
const rules = Number(process.argv[3] ?? WOODS_BALANCE_RULES);
const firstSeed = Number(process.argv[5] ?? 1);
if (
  !Number.isSafeInteger(count) ||
  count < 1 ||
  !Number.isSafeInteger(firstSeed) ||
  firstSeed < 0 ||
  firstSeed + count > 0x100000000
)
  throw new Error("Expected a positive seed count and a valid first seed.");

const gear = {
  gem: ["FANG_CHARM", "VITAL_SEED", "COPPERTRAIL_BRACER"],
  emberhorn: ["CINDERPATCH_CREST", "CINDERPATCH_COLLAR", "CINDERPATCH_BRACER"],
  leafwing: ["BUDSCOUT_CREST", "BUDSCOUT_COLLAR", "BUDSCOUT_BRACER"],
  duskfox: ["CINDERPATCH_CREST", "CINDERPATCH_COLLAR", "CINDERPATCH_BRACER"],
};

const presets = [
  { name: "starter", team: ["gem", "leafwing"], level: 1 },
  {
    name: "geared",
    team: ["gem", "leafwing", "emberhorn"],
    level: 10,
    geared: true,
  },
  {
    name: "tactical",
    team: ["gem", "leafwing", "emberhorn"],
    level: 10,
    geared: true,
    tactical: true,
  },
  {
    name: "fire-lead",
    team: ["emberhorn", "leafwing", "gem"],
    level: 10,
    geared: true,
    tactical: true,
  },
  {
    name: "neutral",
    team: ["duskfox", "leafwing", "gem"],
    level: 10,
    geared: true,
    tactical: true,
  },
];
const selected =
  process.argv[4]?.split(",") ?? presets.map((preset) => preset.name);

function forecast(state) {
  const hero = state.heroes[state.actor];
  const enemy = state.enemies[state.target];
  const kit = enemy.kit && enemySkillKit(enemy.kit, state.rules);
  const cast =
    enemy.rage >= 100 ? kit?.ultimate : enemy.mana >= 40 ? kit?.normal : null;
  const power =
    cast &&
    (hero.hp < hero.maxHp * 0.4
      ? (cast.woundedPower ?? cast.power)
      : cast.power);
  return (
    enemy.atk *
    (1.4 + (power ?? 0) / 100) *
    elementMultiplier(enemy.element, hero.element)
  );
}

function chooseSwap(state, tactical) {
  const hero = state.heroes[state.actor];
  const enemy = state.enemies[state.target];
  const incoming = tactical ? forecast(state) : 0;
  const danger = incoming - hero.guard >= hero.hp * 0.75;
  const weights = {
    attack: 35,
    rage: tactical && state.rage >= 76 ? 23 : 16,
    mana: tactical && hero.mana >= 22 && hero.mana < 40 ? 14 : 8,
    heal:
      hero.hp < hero.maxHp
        ? danger
          ? 55
          : tactical && hero.hp < hero.maxHp * 0.55
            ? 17
            : 6
        : 0,
    guard: danger ? 50 : tactical && incoming > hero.maxHp * 0.22 ? 17 : 4,
  };
  const options = legalMoves(state.board).map((move) => {
    const rewards = Object.fromEntries(previewMatchMove(state, move).collected);
    const pressure = tactical
      ? incoming -
        hero.guard -
        Math.min(
          hero.maxHp - hero.hp,
          (rewards.heal ?? 0) * hero.maxHp * 0.02,
        ) -
        (rewards.guard ?? 0) * hero.maxHp * 0.04
      : 0;
    const kills =
      ((rewards.attack ?? 0) *
        hero.atk *
        (hero.nextAttackMultiplier ?? 1) *
        elementMultiplier(hero.element, enemy.element)) /
        3 >=
      enemy.hp + (enemy.guard ?? 0);
    const score = Object.entries(weights).reduce(
      (sum, [kind, weight]) => sum + weight * (rewards[kind] ?? 0),
      0,
    );
    return {
      move,
      score: score + (tactical && kills ? 9999 : 0),
      pressure,
      kills,
    };
  });
  return options.sort((a, b) => b.score - a.score)[0];
}

function measure(stage, preset) {
  const team = stage === 1 && preset.name === "starter" ? ["gem"] : preset.team;
  const builds = Object.fromEntries(
    team.map((pet) => [
      pet,
      combatStats(
        pet,
        preset.geared
          ? gear[pet].map((code) => equipmentDefinition(code).bonus)
          : [],
        preset.level,
      ),
    ]),
  );
  let wins = 0,
    turns = 0,
    normal = 0,
    ultimate = 0,
    timeouts = 0,
    stars3 = 0,
    switches = 0;
  for (let seed = firstSeed; seed < firstSeed + count; seed++) {
    let state = createOpeningBattle(stage, team, builds, seed, rules);
    function play(move) {
      const out = applyOpeningMove(state, move);
      if (!out.ok) throw new Error(out.reason);
      state = out.state;
      switches += Number(move[0] === "switch");
      for (const frame of out.frames) {
        normal += Number(frame.enemySkill === "normal");
        ultimate += Number(frame.enemySkill === "ultimate");
      }
    }
    while (state.status === "active") {
      if (state.pendingEnemyIndex !== undefined) {
        const next = state.heroes.findIndex((pet) => pet.hp > 0);
        play(["switch", next]);
        continue;
      }
      if (state.rage >= 100) play(["ultimate"]);
      if (state.status !== "active") break;
      const hero = state.heroes[state.actor];
      if (hero.mana >= 40 && !hero.usedSkill) play(["skill"]);
      if (state.status !== "active") break;
      const choice = chooseSwap(state, preset.tactical);
      if (
        preset.tactical &&
        !state.switchCooldown &&
        !choice.kills &&
        choice.pressure > hero.hp * 0.88 &&
        state.turn < 19
      ) {
        const replacement = state.heroes.findIndex(
          (pet, i) =>
            i !== state.actor &&
            pet.hp > Math.max(hero.hp * 1.8, forecast(state) * 1.2),
        );
        if (replacement >= 0) {
          play(["switch", replacement]);
          continue;
        }
      }
      play(["swap", ...choice.move]);
    }
    wins += Number(state.status === "won");
    stars3 += Number(state.status === "won" && victoryStars(state) === 3);
    timeouts += Number(
      state.status === "lost" && state.heroes.some((hero) => hero.hp > 0),
    );
    turns += state.turn;
  }
  const mean = (total) => (total / count).toFixed(2);
  return {
    stage,
    wins,
    stars3,
    timeouts,
    KOs: count - wins - timeouts,
    turns: mean(turns),
    skills: mean(normal),
    ultimates: mean(ultimate),
    switches: mean(switches),
  };
}

for (const preset of presets.filter((preset) =>
  selected.includes(preset.name),
)) {
  console.log(preset.name, { rules, count, firstSeed });
  console.table(OPENING.map(({ stage }) => measure(stage, preset)));
}
