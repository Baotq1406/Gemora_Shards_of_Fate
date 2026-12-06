import {
  combatStats,
  enhancedBonus,
  equipmentCatalog,
  legalMoves,
  previewMatchMove,
  SPECIES_SKILLS,
} from "../packages/game-core/src/index.ts";
import {
  applyOpeningMove,
  createStoryBattle,
  OPENING,
} from "../packages/game-core/src/opening.ts";

const cases = [
  { set: "FROSTFIN", stage: 4, team: ["gem"], level: 1, gearLevel: 0 },
  {
    set: "SUNFORGE_SOVEREIGN",
    stage: 10,
    team: ["gem"],
    level: 1,
    gearLevel: 0,
  },
  {
    set: "ECLIPSE_REGENT",
    stage: 10,
    team: ["emberhorn"],
    level: 30,
    gearLevel: 6,
    bossScale: 2.8,
  },
  {
    set: "TIDEGUARD",
    stage: 8,
    team: ["leafwing", "emberhorn", "coralfin"],
    level: 30,
    gearLevel: 3,
    bossScale: 2.4,
  },
  {
    set: "VERDANT_SENTINEL",
    stage: 8,
    team: ["leafwing", "gem", "coralfin"],
    level: 60,
    gearLevel: 9,
    bossScale: 3.8,
  },
  {
    set: "HONEYBLOOM",
    stage: 2,
    team: ["coralfin", "leafwing", "gem"],
    level: 1,
    gearLevel: 0,
  },
  {
    set: "PRISM_WARDEN",
    stage: 10,
    team: ["coralfin", "gem", "emberhorn"],
    level: 60,
    gearLevel: 9,
    bossScale: 4.1,
  },
];

function pickMove(state, setCode) {
  const hero = state.heroes[state.actor];
  const weights = {
    attack: 5,
    mana: hero.mana >= 85 ? 0.5 : 2,
    rage: state.rage >= 92 ? 0.5 : 2.5,
    heal: hero.hp / hero.maxHp <= 0.72 ? 4.5 : 0.5,
    guard: state.turn % 3 === 0 && state.enemies[0].pattern === "heavy" ? 5 : 1,
  };
  let best,
    score = -Infinity;
  for (const move of legalMoves(state.board)) {
    const collected = new Map(previewMatchMove(state, move, null).collected);
    const bonus =
      setCode === "FROSTFIN" && collected.has("attack") && collected.has("mana")
        ? 1.5
        : 0;
    const rating = [...collected].reduce(
      (total, [kind, count]) => total + weights[kind] * count,
      bonus,
    );
    if (rating > score) {
      best = move;
      score = rating;
    }
  }
  return best;
}

function simulate(config, seed, useEffect) {
  const { set, stage, team, level, gearLevel, bossScale = 1 } = config;
  const encounter = OPENING[stage - 1];
  const gear = equipmentCatalog.filter((item) => item.set?.code === set);
  const builds = Object.fromEntries(
    team.map((species, i) => {
      const bonuses =
        i === 0 ? gear.map(({ bonus }) => enhancedBonus(bonus, gearLevel)) : [];
      return [
        species,
        {
          ...combatStats(species, bonuses, level),
          ...(i === 0 && useEffect && { equipmentSet: set }),
        },
      ];
    }),
  );
  const counters = {
    dealt: 0,
    healed: 0,
    absorbed: 0,
    triggered: 0,
    bonusDamage: 0,
    prevented: 0,
    bonusHealing: 0,
    bonusShield: 0,
    bonusMana: 0,
    earlierCast: 0,
  };
  const bonusMana = new Map();
  function record(result) {
    for (const frame of result.frames) {
      const tagged = frame.effects.filter(
        (effect) => effect.equipmentSet === set,
      );
      if (tagged.length) counters.triggered++;
      for (const effect of frame.effects) {
        if (effect.kind === "skill" || effect.kind === "attack")
          counters.dealt += effect.amount;
        if (effect.kind === "heal") counters.healed += effect.amount;
        if (effect.kind === "enemy") counters.absorbed += effect.blocked ?? 0;
      }
      for (const effect of tagged) {
        if (effect.kind === "enemy")
          counters.prevented += effect.equipmentAmount ?? 0;
        if (effect.kind === "skill" || effect.kind === "attack")
          counters.bonusDamage += effect.equipmentAmount ?? 0;
        if (effect.kind === "heal") counters.bonusHealing += effect.amount;
        if (effect.kind === "guard") counters.bonusShield += effect.amount;
        if (effect.kind === "mana") {
          counters.bonusMana += effect.amount;
          bonusMana.set(
            effect.target,
            (bonusMana.get(effect.target) ?? 0) + effect.amount,
          );
        }
      }
    }
  }
  let state = createStoryBattle(
    {
      ...encounter,
      hp: Math.round(encounter.hp * bossScale),
      atk: Math.round(encounter.atk * bossScale),
    },
    team,
    builds,
    record,
    seed,
  );
  function play(move) {
    const result = applyOpeningMove(state, move);
    if (!result.ok) throw new Error(result.reason);
    record(result);
    state = result.state;
  }
  while (state.status === "active") {
    let hero = state.heroes[state.actor];
    const reserve = state.heroes.findIndex(
      (pet, i) => i !== state.actor && pet.hp > pet.maxHp * 0.3,
    );
    if (state.pendingEnemyIndex !== undefined) {
      const living = state.heroes.findIndex((pet) => pet.hp > 0);
      play(["switch", reserve >= 0 ? reserve : living]);
      continue;
    }
    const skills = SPECIES_SKILLS[hero.species];
    const foe = state.enemies[0];
    const strained = state.heroes.some(
      (pet) => pet.hp > 0 && pet.hp / pet.maxHp < 0.45,
    );
    const holdEclipse =
      hero.species === team[0] &&
      set === "ECLIPSE_REGENT" &&
      foe.hp > foe.maxHp * 0.4 &&
      state.turn < 18;
    if (
      state.rage >= 100 &&
      !holdEclipse &&
      (hero.species !== "coralfin" || strained)
    )
      play(["ultimate"]);
    if (state.status !== "active") break;
    if (
      hero.mana >= 40 &&
      !hero.usedSkill &&
      (skills.normal.name !== "Healing Wave" ||
        state.heroes.some((pet) => pet.hp > 0 && pet.maxHp - pet.hp >= 80))
    ) {
      const credit = bonusMana.get(state.actor) ?? 0;
      if (hero.mana - credit < 40) counters.earlierCast++;
      bonusMana.set(state.actor, Math.max(0, credit - 40));
      play(["skill"]);
    }
    if (state.status !== "active") break;
    hero = state.heroes[state.actor];
    if (
      reserve !== -1 &&
      state.switchCooldown === 0 &&
      hero.hp < hero.maxHp * 0.24 &&
      state.heroes[reserve].hp > hero.hp
    ) {
      play(["switch", reserve]);
      continue;
    }
    play(["swap", ...pickMove(state, set)]);
  }
  return {
    win: Number(state.status === "won"),
    turns: state.turn,
    ...counters,
  };
}

function summarize(variants) {
  const result = {};
  for (const key of Object.keys(variants[0])) {
    if (key === "turns") continue;
    result[key] = +(
      variants.reduce((sum, row) => sum + row[key], 0) / variants.length
    ).toFixed(3);
  }
  const finishing = variants
    .filter((row) => row.win)
    .map((row) => row.turns)
    .sort((a, b) => a - b);
  result.medianWinTurns = finishing.length
    ? (finishing[Math.floor((finishing.length - 1) / 2)] +
        finishing[Math.floor(finishing.length / 2)]) /
      2
    : null;
  return result;
}

const [, , filter, count = "200"] = process.argv;
const seeds = Number(count);
const selected = cases.filter((config) => !filter || filter === config.set);
if (!selected.length || !Number.isSafeInteger(seeds) || seeds < 2)
  throw new Error(
    "Usage: node scripts/check-equipment-balance.mjs [SET_CODE] [seed count >= 2]",
  );

for (const config of selected) {
  const without = [],
    withSet = [];
  for (let i = 0; i < seeds; i++) {
    const seed = (Math.imul(i + 1, 2654435761) + config.stage) >>> 0;
    without.push(simulate(config, seed, false));
    withSet.push(simulate(config, seed, true));
  }
  const pairs = withSet.map((row, i) => row.win - without[i].win);
  const difference = pairs.reduce((sum, value) => sum + value, 0) / seeds;
  const error = Math.sqrt(
    pairs.reduce((sum, value) => sum + (value - difference) ** 2, 0) /
      (seeds * (seeds - 1)),
  );
  const interval = error
    ? [difference - 1.96 * error, difference + 1.96 * error].map(
        (n) => +(100 * n).toFixed(1),
      )
    : null;
  console.log(
    JSON.stringify({
      config,
      seeds,
      without: summarize(without),
      withSet: summarize(withSet),
      winChangePoints: +(100 * difference).toFixed(1),
      pairedInterval95Points: interval,
    }),
  );
}
