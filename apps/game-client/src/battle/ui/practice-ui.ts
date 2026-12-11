import {
  DUMMY_TIERS,
  enemyIntent,
  describeEnemySkill,
  enemySkillKit,
  PET_SKILL_DESIGN,
  SPECIES_SKILLS,
  combatStatus,
  usesPetSkills,
  type Battle,
  equipmentEffects,
  equipmentSets,
  matchupText,
  type Element as PetElement,
  type PracticeOptions,
} from "@gemora/game-core";

import { PETS, petArt } from "../effects/pet-art";
import { skillIcon } from "../effects/skill-art";
import {
  fieldVfx,
  fighterVfx,
  shieldBadges,
  targetVfx,
} from "../effects/skill-vfx";
import { isLegacySpecies, legacySkillType } from "@gemora/game-core/catalog";

const num = (n: number) => n.toLocaleString("en-US");
const icon = (kind: string) =>
  `<img src="/art/board/icons/${kind}.svg" width="16" height="16" alt="">`;
const elementName = (element: PetElement) =>
  element[0].toUpperCase() + element.slice(1);
const elementBadge = (element: PetElement) =>
  `<span class="b-pet-element" data-element="${element}">${elementName(element)}</span>`;
const meter = (value: number, max: number, cls: string) =>
  `<span class="b-meter ${cls}"><i style="width:${Math.max(0, Math.min(100, (value / max) * 100))}%"></i></span>`;

function equipmentDetails(state: Battle) {
  const pet = state.heroes[state.actor];
  const worn = pet.equipmentSet;
  if (!worn) return "";
  const set = equipmentSets.find((entry) => entry.effect === worn)!;
  const timer =
    pet.sunforgeUntil !== undefined
      ? " · Next Sword attack primed"
      : (pet.wardenReadyTurn ?? 0) > state.turn
        ? ` · Ready in ${pet.wardenReadyTurn! - state.turn} turns`
        : "";
  const metrics = state.practice?.metrics.equipment;
  const totals = metrics
    ? Object.entries({
        "Extra damage": metrics.damage,
        "Damage prevented": metrics.prevented,
        "HP restored": metrics.healing,
        "Shield granted": metrics.shield,
        "Mana granted": metrics.mana,
      })
        .filter(([, value]) => value > 0)
        .map(([label, value]) => `<span>${label} ${value}</span>`)
        .join("")
    : "";
  return `<b data-battle-set title="${equipmentEffects[worn].description}">${set.name}${timer}</b>${totals}`;
}

/** Core emits complete snapshots for each fall. Keep mounted HUD controls and images
 * through those frames when their displayed values are identical. Weak keys follow
 * the screen lifetime, including replacement of a card or a complete route exit. */
const renderedMarkup = new WeakMap<Element, string>();
function updateMarkup(element: Element, html: string) {
  if (renderedMarkup.get(element) === html) return false;
  element.innerHTML = html;
  renderedMarkup.set(element, html);
  return true;
}

function statRow(symbol: string, bar: string, value: string, attribute = "") {
  return `${icon(symbol)}${bar}<strong ${attribute}>${value}</strong>`;
}

function renderStatCard(
  card: HTMLDetailsElement,
  name: string,
  rows: string[],
  details: string,
  shield: string,
) {
  const summary = card.querySelector("summary")!;
  // Keep row slots mounted so a payout never replaces the HP meter.
  if (summary.children.length !== rows.length + 1)
    summary.innerHTML =
      '<span class="b-stat-heading"></span>' +
      rows.map(() => '<span class="b-stat-row"></span>').join("");
  updateMarkup(
    summary.children[0],
    `<span class="b-stat-name">${name}</span>${shield}`,
  );
  rows.forEach((row, i) => updateMarkup(summary.children[i + 1], row));
  updateMarkup(card.querySelector(".b-stat-details")!, details);
}

function setStageVfx(parent: HTMLElement, className: string, markup: string) {
  let layer = parent.querySelector<HTMLElement>(`.${className}`);
  if (!markup) {
    layer?.remove();
    return;
  }
  if (!layer) {
    layer = document.createElement("span");
    layer.className = className;
    layer.setAttribute("aria-hidden", "true");
    parent.append(layer);
  }
  updateMarkup(layer, markup);
}

function shieldValue(guard: number, attribute: string, badges = "") {
  return `<span class="b-shield-value" ${attribute} title="Shield · ${guard}">${icon("guard")}${num(guard)}<span class="b-sr-only"> shield</span>${badges}</span>`;
}

/** Keep fighter nodes alive through board frames so animations do not restart. */
export function renderPracticeHud(
  root: HTMLElement,
  state: Battle,
  busy: boolean,
  options: PracticeOptions,
  enemySprite?: string,
): void {
  const hero = state.heroes[state.actor],
    pet = PETS[hero.species];
  const enemy = state.enemies[state.target],
    tier = DUMMY_TIERS[options.tier];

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
  const hp = (current: number, max: number) =>
    `${num(current)}<span class="b-sr-only"> / ${num(max)} HP</span>`;
  renderStatCard(
    root.querySelector<HTMLDetailsElement>("#b-player-hud")!,
    hero.name,
    [
      statRow(
        "heal",
        meter(hero.hp, hero.maxHp, "b-hp-meter"),
        hp(hero.hp, hero.maxHp),
        `data-hp="${state.actor}"`,
      ),
      statRow(
        "mana",
        meter(hero.mana, 100, "b-mana-meter"),
        `${hero.mana}<span class="b-sr-only">/100 MP</span>`,
        `data-mana="${state.actor}"`,
      ),
    ],
    `<span>${pet.role}</span><span>HP ${num(hero.hp)} / ${num(hero.maxHp)}</span><span>MP ${hero.mana}/100</span><span>ATK ${hero.atk}</span>${equipmentDetails(state)}${combatStatus(
      hero,
    )
      .map((label) => `<span>${label}</span>`)
      .join(
        "",
      )}${hero.persistentGuard ? `<span>Persistent shield: ${hero.persistentGuard}</span>` : ""}${hero.nextAttackMultiplier ? `<span data-next-attack>Next attack +${Math.round((hero.nextAttackMultiplier - 1) * 100)}%</span>` : ""}${state.story ? `<span>SPD ${hero.speed} · Crit ${hero.critRateBp / 100}% · Crit DMG ${hero.critDamageBp / 100}% · Dodge ${hero.dodgeRateBp / 100}%</span>` : ""}`,
    shieldValue(hero.guard, `data-guard="${state.actor}"`, shieldBadges(hero)),
  );
  const kit = enemy.kit && enemySkillKit(enemy.kit, state.rules);
  const intent =
    kit && state.status === "active" && !state.enemyMoving
      ? enemyIntent(enemy, state.turn, state.rules)
      : "";
  const skillDetails = kit
    ? `<span class="b-foe-skill">40 MP · ${describeEnemySkill(kit.normal)}</span><span class="b-foe-skill">100 Rage · ${describeEnemySkill(kit.ultimate)}</span>`
    : "";
  renderStatCard(
    root.querySelector<HTMLDetailsElement>("#b-target-hud")!,
    enemy.name,
    [
      statRow(
        "heal",
        meter(enemy.hp, enemy.maxHp, "b-enemy-meter"),
        enemy.immortal
          ? "&infin;<span class='b-sr-only'> HP</span>"
          : hp(enemy.hp, enemy.maxHp),
      ),
      ...(kit
        ? [
            `<span class="b-enemy-charge" data-enemy-intent="${intent ? (enemy.rage === 100 ? "ultimate" : "normal") : ""}" aria-live="polite">${intent || `MP ${enemy.mana ?? 0} · Rage ${enemy.rage ?? 0}`}</span>`,
          ]
        : []),
    ],
    `<span>${enemy.element}</span><span>${hpLabel}</span><span>DEF ${enemy.def}</span>${skillDetails}${state.story ? `<span>SPD ${enemy.speed} · MP ${enemy.mana ?? 0} · Rage ${enemy.rage ?? 0}</span>` : ""}<span>${enemy.immortal ? "Never attacks" : `ATK ${enemy.atk}`}</span>${enemy.pattern ? `<span>${enemyIntent(enemy, state.turn, state.rules)}${enemy.guard ? ` · ${enemy.guard} shield` : ""}</span>` : ""}${combatStatus(
      enemy,
    )
      .map((label) => `<span>${label}</span>`)
      .join("")}<b data-matchup>${matchup}${incoming}</b>`,
    enemy.guard ? shieldValue(enemy.guard, "data-target-guard") : "",
  );
  const stage = root.querySelector<HTMLElement>("#b-pet-stage")!;
  if (stage.dataset.pet !== hero.species) {
    stage.dataset.pet = hero.species;
    stage.innerHTML = `<div class="b-fighter-tag"><i></i> ACTIVE PET</div><div class="b-pet-figure" data-stage-hero="${state.actor}"><div class="b-ground-shadow"></div><div class="b-pet-motion"><img class="b-pet-art" src="${petArt(hero.species, true)}" width="256" height="256" alt="${hero.name}">${pet.art ? `<span class="b-pet-sprite" aria-hidden="true" data-art="${pet.art}"></span>` : ""}</div></div><div class="b-fighter-name"><span class="b-active-pet-name">${hero.name}${elementBadge(hero.element)}</span></div>`;
  }
  stage.querySelector<HTMLElement>("[data-stage-hero]")!.dataset.stageHero =
    String(state.actor);
  const dummyStage = root.querySelector<HTMLElement>("#b-dummy-stage")!;
  const atlas = enemySprite?.startsWith("/art/enemies/nature/")
    ? enemySprite.replace("/nature/", "/nature/battle/").replace(".webp", "")
    : undefined;
  const dummyKey = `${enemySprite ?? options.tier}-${state.enemies.length}`;
  if (dummyStage.dataset.setup !== dummyKey) {
    dummyStage.dataset.setup = dummyKey;
    dummyStage.innerHTML = `<div class="b-fighter-tag b-target-tag">${isPractice ? "TRAINING TARGET" : "OPPONENT"}</div><div class="b-dummy-group" data-count="${state.enemies.length}">${state.enemies.map((e, i) => `<button class="b-dummy" data-target="${i}" aria-label="Target ${e.name}"><span class="b-target-arrow">▼</span><span class="b-ground-shadow"></span><span class="b-enemy-visual"><img src="${enemySprite ?? "/art/training/dummy-v1.webp"}" width="640" height="640" alt="${e.name}">${atlas ? `<span aria-hidden="true" class="b-enemy-clip" data-enemy-atlas="${atlas}"></span>` : ""}</span><span class="b-dummy-index">${i + 1}</span></button>`).join("")}</div><div class="b-fighter-name">${isPractice ? tier.name : enemy.name}<small>${enemy.immortal ? "Infinite HP" : enemy.element.toUpperCase()}</small></div>`;
  }
  dummyStage
    .querySelectorAll<HTMLButtonElement>("[data-target]")
    .forEach((b) => {
      const active = Number(b.dataset.target) === state.target;
      b.classList.toggle("is-target", active);
      b.setAttribute("aria-pressed", String(active));
      b.disabled =
        disabled ||
        state.pendingEnemyIndex !== undefined ||
        state.enemies[Number(b.dataset.target)].hp <= 0;
    });
  const statuses = root.querySelector<HTMLElement>("[data-combat-status]")!;
  const field = state.field;
  const petMotion = root.querySelector<HTMLElement>(".b-pet-motion")!;
  setStageVfx(petMotion, "b-fighter-vfx", fighterVfx(hero));
  const board = root.querySelector<HTMLElement>("#b-board")!;
  if (field) board.dataset.spellField = field.kind;
  else delete board.dataset.spellField;
  setStageVfx(
    board.parentElement!,
    "b-field-vfx",
    field ? fieldVfx(field.kind) : "",
  );
  root.querySelectorAll<HTMLElement>("[data-target]").forEach((node) => {
    const target = state.enemies[Number(node.dataset.target)];
    setStageVfx(node, "b-target-vfx", target ? targetVfx(target) : "");
  });
  const activeEffects = [
    ...(field
      ? [
          field.kind === "burning"
            ? `Burning Field · ${field.remaining} · Fire +25% / Water −25%`
            : `Radiant Field · ${field.remaining} · ${field.side === "player" ? "Allies" : "Enemies"} +15%`,
        ]
      : []),
    ...combatStatus(hero).map((label) => `${hero.name} · ${label}`),
    ...combatStatus(enemy).map((label) => `${enemy.name} · ${label}`),
  ];
  const statusMarkup = activeEffects
    .map((label) => `<span>${label}</span>`)
    .join("");
  if (statuses.innerHTML !== statusMarkup) statuses.innerHTML = statusMarkup;
  statuses.hidden = activeEffects.length === 0;
  const replacing = state.pendingEnemyIndex !== undefined;
  const wait = replacing ? 0 : state.switchCooldown;
  const reserves = state.heroes.filter((h, i) => i !== state.actor && h.hp > 0);
  const nav = root.querySelector<HTMLElement>("#b-pet-switch")!;
  nav.classList.toggle("needs-pet", replacing && !busy);

  const wheelLabel = replacing
    ? "Choose a pet"
    : wait
      ? `Switch in ${wait} turns`
      : "Hold and slide to switch pets";
  const wheelChanged = updateMarkup(
    nav,
    `<button type="button" class="b-switch-wheel" aria-label="${wheelLabel}" aria-expanded="${replacing && !busy}" aria-controls="b-switch-slots" ${disabled || wait || !reserves.length || replacing ? "disabled" : ""}><img src="${petArt(hero.species)}" alt="" draggable="false"><svg class="b-switch-mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.7 10a7.5 7.5 0 0 1 13.7-2.2l1.1 1.8m0-4v4h-4M19.3 14a7.5 7.5 0 0 1-13.7 2.2l-1.1-1.8m0 4v-4h4"/></svg>${wait ? `<strong>${wait}</strong>` : ""}</button><span class="b-switch-label" data-switch-status>${replacing ? "Choose a pet" : wait ? `SWITCH IN ${wait} TURN${wait === 1 ? "" : "S"}` : state.story ? "SWITCH · END TURN" : "SWITCH PET"}</span><div class="b-switch-slots" id="b-switch-slots">${state.heroes
      .map(
        (h, i) =>
          `<button class="b-switch-pet ${i === state.actor ? "is-active" : ""}" data-sfx-click="off" data-actor="${i}" data-hero-card="${i}" data-reserve="${reserves.indexOf(h)}" aria-label="Switch to ${h.name}, ${elementName(h.element)}${wait && i !== state.actor ? ` · ${wait} turns remaining` : ""}" aria-pressed="${i === state.actor}" title="${h.name} · ${h.hp}/${h.maxHp} HP · ${h.mana}/100 MP${combatStatus(
            h,
          )
            .map((label) => " · " + label)
            .join(
              "",
            )}${wait && i !== state.actor ? ` · Wait ${wait} turns` : ""}" ${disabled || h.hp <= 0 || (wait > 0 && i !== state.actor) ? "disabled" : ""}><img src="${petArt(h.species)}" width="64" height="64" alt="">${shieldBadges(h)}<span class="b-switch-pet-name">${h.name}${elementBadge(h.element)}<em>${h.hp}/${h.maxHp} HP</em></span>${meter(h.hp, h.maxHp, "b-hp-meter")}${wait && i !== state.actor ? `<small class="b-switch-wait">${wait}T</small>` : ""}</button>`,
      )
      .join(
        "",
      )}</div>${isPractice ? `<label class="b-switch-rule" title="Practice only: wait 3 completed matching turns after switching. Disable to clear the wait immediately."><input type="checkbox" data-switch-rule ${options.switchCooldown ? "checked" : ""} ${busy ? "disabled" : ""}><span>Switch cooldown</span><span class="b-switch-duration">3 turns</span></label>` : ""}`,
  );
  if (wheelChanged) nav.classList.remove("wheel-open");
  const skills = root.querySelector<HTMLElement>("#b-skills")!;
  // Keep each interactive button mounted across payouts, including the frame in which it becomes ready.
  for (const ultimate of [false, true]) {
    const kind = ultimate ? "ultimate" : "normal";
    const newSkill = PET_SKILL_DESIGN[hero.species][kind];
    const legacy =
      !usesPetSkills(state) && isLegacySpecies(hero.species)
        ? hero.species
        : undefined;
    const oldSkill = legacy ? SPECIES_SKILLS[legacy][kind] : undefined;
    const skill = oldSkill ?? newSkill;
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
    const type = legacy ? legacySkillType(legacy) : undefined;
    const power = !oldSkill
      ? newSkill.summary
      : "nextAttackMultiplier" in oldSkill
        ? "50 shield / +35% hit"
        : `${Math.round(oldSkill.power * 100)}% ${type === "damage" ? "ATK" : type}`;
    const index = Number(ultimate);
    let button = skills.children[index] as HTMLButtonElement | undefined;
    if (!button || button.dataset.species !== hero.species) {
      const template = document.createElement("template");
      template.innerHTML = `<button data-sfx-click="off" class="b-active-skill ${ultimate ? "b-ultimate-skill" : ""} ${ultimate && !unavailable ? "is-ready" : ""}" ${ultimate ? "data-ultimate" : `data-skill="${state.actor}"`} aria-label="${skill.name} · ${ultimate ? "100 Rage" : "40 mana"}" aria-describedby="${id}" title="${skill.description} ${ultimate ? "Costs 100 Rage; no mana required." : "Costs 40 mana; once per pet each turn."}" ${disabled || replacing || unavailable ? "disabled" : ""}><span class="b-skill-icon" aria-hidden="true">${skillIcon(hero.species, ultimate)}${ultimate ? '<i class="b-ultimate-badge">ULT</i>' : ""}</span><span class="b-skill-copy"><b>${skill.name}</b><span>${ultimate ? "100 Rage" : "40 MP"} · ${power}</span><small>${status}</small></span><span id="${id}" class="b-sr-only">${skill.description} ${status}.</span></button>`;
      const next = template.content.firstElementChild as HTMLButtonElement;
      next.dataset.species = hero.species;
      if (button) button.replaceWith(next);
      else skills.append(next);
      button = next;
    }
    if (!ultimate) button.dataset.skill = String(state.actor);
    button.disabled = disabled || replacing || unavailable;
    button.classList.toggle("is-ready", ultimate && !unavailable);
    const text = button.querySelector("small")!;
    if (text.textContent !== status) text.textContent = status;
    const description = button.querySelector(".b-sr-only")!;
    const detail = skill.description + " " + status + ".";
    if (description.textContent !== detail) description.textContent = detail;
  }
  const rage = root.querySelector<HTMLElement>("#b-rage")!;
  if (!rage.firstElementChild) {
    rage.classList.toggle("b-rage-practice", isPractice);
    const action = isPractice
      ? '<button type="button" class="b-rage-fill" data-fill-rage aria-label="Fill Rage to 100%" title="Fill Rage to 100%">Max</button>'
      : "<small hidden>Ultimate ready</small>";
    rage.innerHTML = `<span>${icon("rage")} <span class="b-rage-name">Rage</span></span>${meter(0, 100, "b-rage-meter")}<strong data-rage></strong>${action}`;
  }
  const rageValue = rage.querySelector("strong")!;
  if (rageValue.textContent !== state.rage + "/100") {
    rageValue.textContent = state.rage + "/100";
    rage.querySelector<HTMLElement>(".b-meter i")!.style.width =
      state.rage + "%";
    rage.querySelector("small")?.toggleAttribute("hidden", state.rage !== 100);
  }
  const fill = rage.querySelector<HTMLButtonElement>("[data-fill-rage]");
  if (fill) fill.disabled = disabled || replacing || state.rage === 100;
  root.querySelector("#b-turn")!.textContent = String(state.turn);
  const phase = root.querySelector<HTMLElement>("#b-phase")!;
  phase.hidden = !busy && !replacing && state.status === "active";
  phase.textContent = busy
    ? state.enemyMoving
      ? "Enemy turn"
      : "Resolving…"
    : state.status === "active"
      ? replacing
        ? "Choose a pet"
        : "Your turn"
      : state.status === "won"
        ? "Victory"
        : "Defeat";
  root
    .querySelectorAll<HTMLButtonElement>(
      "[data-reset],[data-settings],[data-hint]",
    )
    .forEach((b) => {
      b.disabled = busy || (replacing && b.hasAttribute("data-hint"));
    });
}
