import {
  combatStats,
  equipmentEffects,
  PET_SKILL_DESIGN,
  type Species,
} from "@gemora/game-core";
import { type PetSpecies } from "@gemora/game-core/catalog";
import { equipmentStars, shrinePool } from "@gemora/game-core/economy";
import { petArt } from "../battle/effects/pet-art";
import { skillIcon } from "../battle/effects/skill-art";
import { escapeHtml } from "../home/home-services";
import type { GearItem, Roster } from "../api/players";
import { equipmentIcon, equipmentOnPet, format, stats } from "./pet-equipment";

export type OwnedPet = Roster["pets"][number];
export const positions = ["Lead", "Reserve 1", "Reserve 2"];
export const rarity = (species: PetSpecies) =>
  ([3, 4, 5] as const).find((tier) =>
    (shrinePool[tier] as readonly string[]).includes(species),
  );

/** Both the Shrine and the roster use the approved final portrait of each dragon. */
export function portrait(species: PetSpecies) {
  return petArt(species);
}

export function card(pet: OwnedPet, team: readonly Species[]) {
  const role = team.findIndex((s) => s === pet.species);
  const tier = rarity(pet.species);
  return `<button data-pick="${pet.species}" class="pet-card" data-element="${pet.element}" data-tier="${tier ?? 0}">
    <span class="pet-stage">${role >= 0 ? `<small class="pet-role">${positions[role]}</small>` : ""}<img src="${portrait(pet.species)}" loading="lazy" alt=""><small class="pet-rank">${tier ? "★".repeat(tier) : "Starter"}</small></span>
    <span class="pet-caption"><b>${escapeHtml(pet.name)}</b><span>${pet.element} <strong>Lv. ${pet.level}</strong></span></span></button>`;
}

export function total(species: PetSpecies, items: GearItem[], level = 1) {
  return combatStats(
    species,
    items.filter((i) => i.equippedSpecies === species).map((i) => i.bonus),
    level,
  );
}

export function statDetails(
  species: PetSpecies,
  gear: GearItem[],
  level: number,
) {
  const current = total(species, gear, level);
  return `<section class="pet-section"><h3>Stats</h3><dl class="pet-stats">${stats
    .map(
      ([key, label]) =>
        `<div><dt>${label}</dt><dd>${format(key, current[key])}</dd></div>`,
    )
    .join("")}</dl></section>`;
}

export function battleDetails(
  species: Species,
  gear: GearItem[],
  level: number,
) {
  const sets = equipmentOnPet(gear, species)
    .map(
      ({ set, pieces, active }) =>
        `<div class="pet-set" data-active="${Boolean(active)}"><b>${set.name} · ${pieces.size}/3${active ? " · Active" : ""}</b><small>${set.effect ? equipmentEffects[set.effect].description : "Stats only"}</small></div>`,
    )
    .join("");
  const { normal, ultimate } = PET_SKILL_DESIGN[species];
  const skills = (
    [
      [normal, "40 Mana"],
      [ultimate, "100 Rage"],
    ] as const
  )
    .map(
      ([skill, cost], index) =>
        `<div class="pet-skill">${skillIcon(species, index === 1)}<b>${skill.name} · ${cost}</b><small>${skill.description}</small></div>`,
    )
    .join("");
  return `${statDetails(species, gear, level)}
    <section class="pet-section"><h3>Skills</h3>${skills}</section>
    <section class="pet-section"><h3>Equipment</h3><div class="pet-slots">${[
      1, 2, 3,
    ]
      .map((n) => {
        const item = gear.find(
          (i) => i.equippedSpecies === species && i.equipSlot === n,
        );
        return `<button data-slot="${n}" data-tier="${item ? (equipmentStars(item.itemCode) ?? "") : ""}" aria-haspopup="dialog"><small>Slot ${n}</small>${item ? equipmentIcon(item.itemCode) : '<span class="pet-plus" aria-hidden="true">+</span>'}<b>${item ? escapeHtml(item.name) + (item.level ? " +" + item.level : "") : "Equip"}</b></button>`;
      })
      .join("")}</div>${sets}</section>`;
}
