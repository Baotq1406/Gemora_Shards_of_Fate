import {
  DUMMY_TIERS,
  SPECIES_SKILLS,
  type Battle,
  SPECIES,
  ELEMENTS,
  matchupText,
  type Species,
  type PracticeOptions,
} from "@gemora/game-core";

import { PETS, petArt } from "./pet-art";
import { OPENING } from "@gemora/game-core/opening";
const num = (n: number) => n.toLocaleString("en-US");
const icon = (kind: string) =>
  `<img src="/art/board/icons/${kind}.svg" width="16" height="16" alt="">`;
const meter = (value: number, max: number, cls: string) =>
  `<span class="b-meter ${cls}"><i style="width:${Math.max(0, Math.min(100, (value / max) * 100))}%"></i></span>`;

/** Keep fighter nodes alive through board frames so animations do not restart. */
export function renderPracticeHud(
  root: HTMLElement,
  state: Battle,
  busy: boolean,
  options: PracticeOptions,
  openingStage?: number,
): void {
  const hero = state.heroes[state.actor],
    pet = PETS[hero.species];
  const enemy = state.enemies[state.target],
    tier = DUMMY_TIERS[options.tier];
  const encounter = openingStage ? OPENING[openingStage - 1] : undefined;
  const isPractice = !!state.practice;
  const hpLabel = enemy.immortal
    ? "∞ HP · Immortal"
    : `${num(enemy.hp)} / ${num(enemy.maxHp)} HP`;
  const matchup = matchupText(hero.element, enemy.element);
  const incoming =
    !isPractice &&
    hero.element !== enemy.element &&
    ["light", "dark"].includes(hero.element) &&
    ["light", "dark"].includes(enemy.element)
      ? " · Enemy also has advantage"
      : "";
  const disabled = busy || state.status !== "active";
  root.querySelector("#b-player-hud")!.innerHTML =
    `<div class="b-hud-title"><b>${hero.name}</b><span>${hero.species === "gem" ? "Normal · Neutral against all elements" : pet.role}</span></div><div class="b-hud-bar">${meter(hero.hp, hero.maxHp, "b-hp-meter")}<strong data-hp="${state.actor}">${num(hero.hp)} / ${num(hero.maxHp)} HP</strong></div><div class="b-hud-sub"><span data-mana="${state.actor}">${icon("mana")}${hero.mana}/100</span><span data-guard="${state.actor}">${icon("guard")}${hero.guard} shield</span><span>ATK ${hero.atk}</span></div>`;
  root.querySelector("#b-target-hud")!.innerHTML =
    `<div class="b-hud-title"><span>${enemy.element.toUpperCase()}</span><b>${enemy.name}</b></div><div class="b-hud-bar">${meter(enemy.hp, enemy.maxHp, "b-enemy-meter")}<strong>${hpLabel}</strong></div><div class="b-hud-sub"><span>DEF ${enemy.def}</span><span>${isPractice ? "Never attacks" : `ATK ${enemy.atk}`}</span><b data-matchup>${matchup}${incoming}</b></div>`;
  const stage = root.querySelector<HTMLElement>("#b-pet-stage")!;
  if (stage.dataset.pet !== hero.species) {
    stage.dataset.pet = hero.species;
    stage.innerHTML = `<div class="b-fighter-tag"><i></i> ACTIVE PET</div><div class="b-pet-figure" data-stage-hero="${state.actor}"><div class="b-ground-shadow"></div><div class="b-pet-motion"><img class="b-pet-art" src="${hero.species === "gem" ? petArt("gem") : `/art/companions/battle/${pet.art}-still.webp`}" width="256" height="256" alt="${hero.name}"><span class="b-pet-sprite" aria-hidden="true" data-art="${pet.art}"></span></div></div><div class="b-fighter-name">${hero.name}<small>${pet.role}</small></div>`;
  }
  stage.querySelector<HTMLElement>("[data-stage-hero]")!.dataset.stageHero =
    String(state.actor);
  const dummyStage = root.querySelector<HTMLElement>("#b-dummy-stage")!;
  const dummyKey = `${openingStage ?? options.tier}-${state.enemies.length}`;
  if (dummyStage.dataset.setup !== dummyKey) {
    dummyStage.dataset.setup = dummyKey;
    dummyStage.innerHTML = `<div class="b-fighter-tag b-target-tag">${isPractice ? "TRAINING TARGET" : "OPPONENT"}</div><div class="b-dummy-group" data-count="${state.enemies.length}">${state.enemies.map((e, i) => `<button class="b-dummy" data-target="${i}" aria-label="Target ${e.name}"><span class="b-target-arrow">▼</span><span class="b-ground-shadow"></span><img src="${encounter ? `/art/enemies/nature/${encounter.sprite}.webp` : "/art/training/dummy-v1.webp"}" width="640" height="640" alt="${e.name}"><span class="b-dummy-index">${i + 1}</span></button>`).join("")}</div><div class="b-fighter-name">${isPractice ? tier.name : enemy.name}<small>${isPractice ? "Infinite HP · Try your skills" : enemy.element.toUpperCase()}</small></div>`;
  }
  dummyStage
    .querySelectorAll<HTMLButtonElement>("[data-target]")
    .forEach((b) => {
      const active = Number(b.dataset.target) === state.target;
      b.classList.toggle("is-target", active);
      b.setAttribute("aria-pressed", String(active));
      b.disabled = disabled || state.enemies[Number(b.dataset.target)].hp <= 0;
    });
  const wait = options.switchCooldown ? state.switchCooldown : 0;
  root.querySelector("#b-pet-switch")!.innerHTML =
    `<span class="b-switch-label" data-switch-status>${wait ? `SWITCH IN ${wait} TURN${wait === 1 ? "" : "S"}` : "SWITCH PET"}</span><div class="b-switch-slots">${state.heroes.map((h, i) => `<button class="b-switch-pet ${i === state.actor ? "is-active" : ""}" data-actor="${i}" data-hero-card="${i}" aria-label="Switch to ${h.name}${wait && i !== state.actor ? ` · ${wait} turns remaining` : ""}" aria-pressed="${i === state.actor}" title="${h.name} · ${h.hp}/${h.maxHp} HP · ${h.mana}/100 MP${wait && i !== state.actor ? ` · Wait ${wait} turns` : ""}" ${disabled || h.hp <= 0 || (wait > 0 && i !== state.actor) ? "disabled" : ""}><img src="${petArt(h.species)}" width="64" height="64" alt=""><span>${h.name}</span>${meter(h.hp, h.maxHp, "b-hp-meter")}${wait && i !== state.actor ? `<small class="b-switch-wait">${wait}T</small>` : ""}</button>`).join("")}</div>${isPractice ? `<label class="b-switch-rule" title="Practice only: wait 3 completed matching turns after switching. Disable to clear the wait immediately."><input type="checkbox" data-switch-rule ${options.switchCooldown ? "checked" : ""} ${busy ? "disabled" : ""}>3-turn switch cooldown</label>` : ""}`;
  root.querySelector("#b-skills")!.innerHTML = ([false, true] as const)
    .map((ultimate) => {
      const skill =
        SPECIES_SKILLS[hero.species][ultimate ? "ultimate" : "normal"];
      const unavailable = ultimate
        ? state.rage < 100
        : hero.mana < 40 || hero.usedSkill;
      const status = ultimate
        ? state.rage === 100
          ? "Ready"
          : `${state.rage}/100 Rage`
        : hero.usedSkill
          ? "Used this turn"
          : hero.mana < 40
            ? `Need ${40 - hero.mana} MP`
            : "Ready";
      const id = ultimate ? "b-ultimate-description" : "b-skill-description";
      const power = `${Math.round(skill.power * 100)}% ${SPECIES[hero.species].skillType === "damage" ? "ATK" : SPECIES[hero.species].skillType}`;
      return `<button class="b-active-skill ${ultimate ? "b-ultimate-skill" : ""} ${ultimate && !unavailable ? "is-ready" : ""}" ${ultimate ? "data-ultimate" : `data-skill="${state.actor}"`} aria-label="${skill.name} · ${ultimate ? "100 Rage" : "40 mana"}" aria-describedby="${id}" title="${skill.description} ${ultimate ? "Costs 100 Rage; no mana required." : "Costs 40 mana; once per pet each turn."}" ${disabled || unavailable ? "disabled" : ""}><span class="b-skill-icon ${hero.species === "gem" ? "b-crystal-skill" : ""}" style="--skill-position:${pet.slot * 50}%" aria-hidden="true">${ultimate ? '<i class="b-ultimate-badge">ULT</i>' : ""}</span><span class="b-skill-copy"><b>${skill.name}</b><span>${ultimate ? "100 Rage" : "40 MP"} · ${power}</span><small>${status}</small></span><span id="${id}" class="b-sr-only">${skill.description} ${status}.</span></button>`;
    })
    .join("");
  root.querySelector("#b-rage")!.innerHTML =
    `<span>${icon("rage")} Rage</span>${meter(state.rage, 100, "b-rage-meter")}<strong data-rage>${state.rage}/100</strong>${state.rage === 100 ? "<small>Ultimate ready</small>" : ""}`;
  root.querySelector("#b-turn")!.textContent = String(state.turn);
  root.querySelector("#b-phase")!.textContent = busy
    ? "Resolving…"
    : state.status === "active"
      ? "Your turn"
      : state.status === "won"
        ? "Victory"
        : "Defeat";
  root
    .querySelectorAll<HTMLButtonElement>(
      "[data-reset],[data-settings],[data-hint]",
    )
    .forEach((b) => {
      b.disabled = busy;
    });
}

export function settingsMarkup(options: PracticeOptions): string {
  return `<form id="b-config"><div class="b-dialog-heading"><div><span>TRAINING GROUNDS</span><h2 id="b-settings-title">Team & targets</h2></div><button type="button" data-close aria-label="Close settings">×</button></div><fieldset><legend>Choose 1–3 pets</legend><div class="b-pet-picker">${(Object.keys(PETS) as Species[]).map((k) => `<label><input type="checkbox" name="pet" value="${SPECIES[k].element}" ${options.pets.includes(SPECIES[k].element) ? "checked" : ""}><img src="${petArt(k)}" width="80" height="80" alt=""><b>${SPECIES[k].name}</b><small>${PETS[k].role}</small></label>`).join("")}</div><p>Use the portraits to switch pets. Each pet keeps its own HP, mana and skill use.</p></fieldset><div class="b-settings-grid"><label>Dummy rank<select name="tier">${Object.entries(
    DUMMY_TIERS,
  )
    .map(
      ([key, t]) =>
        `<option value="${key}" ${key === options.tier ? "selected" : ""}>${t.name} · DEF ${t.def}</option>`,
    )
    .join(
      "",
    )}</select></label><label>Target element<select name="targetElement">${ELEMENTS.map((el) => `<option value="${el}" ${el === (options.targetElement ?? "normal") ? "selected" : ""}>${el[0].toUpperCase() + el.slice(1)}</option>`).join("")}</select></label><label>Target count<select name="count">${[1, 2, 3].map((n) => `<option value="${n}" ${n === options.count ? "selected" : ""}>${n} target${n > 1 ? "s" : ""}</option>`).join("")}</select></label><label>Starting HP<select name="hp">${[50, 75, 100].map((n) => `<option value="${n}" ${n === options.hpPercent ? "selected" : ""}>${n}% HP</option>`).join("")}</select></label><label>Starting mana<select name="mana">${[0, 50, 100].map((n) => `<option value="${n}" ${n === options.mana ? "selected" : ""}>${n} / 100</option>`).join("")}</select></label></div><p class="b-config-notice">Dummies are immortal and never attack. Apply starts a new session. Toggle the switch cooldown below your party at any time between actions.</p><p id="b-form-error" role="alert"></p><div class="b-dialog-actions"><button type="button" class="b-button" data-close>Cancel</button><button type="submit" class="b-button b-primary">Apply & train</button></div></form>`;
}
