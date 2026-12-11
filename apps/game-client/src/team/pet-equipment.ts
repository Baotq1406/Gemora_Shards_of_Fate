import {
  SPECIES,
  enhancedBonus,
  equipmentCatalog,
  equipmentDefinition,
  equipmentEffects,
  equipmentSetProgress,
  type CombatStats,
  type Species,
} from "@gemora/game-core";
import type { GearItem } from "../api/players";
import { ApiError } from "../api/http";

import {
  bagCapacity,
  starterGear,
  currentGearCode,
  salvageYield,
  upgradeRecipe,
  type DismantleSelection,
} from "@gemora/game-core/economy";

export function equipmentIcon(itemCode?: string) {
  const definition = itemCode && equipmentDefinition(itemCode);
  if (!definition) return "";
  const asset = definition.code.toLowerCase().replace(/_/g, "-");
  return `<img class="gear-icon" src="/art/items/${asset}.webp" alt="">`;
}

export function equipmentOnPet(items: GearItem[], species: Species) {
  return equipmentSetProgress(
    items
      .filter((item) => item.equippedSpecies === species)
      .map((item) => item.itemCode),
  );
}

export function setInfo(itemCode: string) {
  const set = equipmentDefinition(itemCode)?.set;
  return set
    ? `${set.name} · ${set.effect ? equipmentEffects[set.effect].description : "Stats only"}`
    : "";
}

export function bonusText(x: GearItem) {
  const b = x.bonus;
  return [
    [b.atkFlat, " ATK"],
    [b.hpFlat, " HP"],
    [b.speedFlat, " SPD"],
    [b.critRateBp / 100, "% Crit"],
    [b.critDamageBp / 100, "% Crit DMG"],
    [b.dodgeRateBp / 100, "% Dodge"],
  ]
    .filter(([n]) => n)
    .map(([n, l]) => "+" + n + l)
    .join(" · ");
}

export interface EquipmentStore {
  list(): Promise<GearItem[]>;
  replace(items: GearItem[]): void;
  bagCount(): number;
  addRewards(codes: string[]): void;
  stones(): number;
  scales(): number;
  addStones(amount: number): void;
  grantScale(): void;
  enhance(id: string, level: number): void;
  dismantle(id: string, amount: number): void;
  dismantleBatch(
    selection: DismantleSelection[],
    usedItemSlots: number,
  ): number;
}

export const stats = [
  ["atk", "ATK"],
  ["maxHp", "HP"],
  ["speed", "SPD"],
  ["critRateBp", "Crit rate"],
  ["critDamageBp", "Crit DMG"],
  ["dodgeRateBp", "Dodge"],
] as const;
export const format = (key: keyof CombatStats, value: number) =>
  key.endsWith("Bp") ? value / 100 + "%" : String(value);

export function previewEquip(
  items: GearItem[],
  species: Species,
  slot: number,
  id: string | null,
) {
  const old = items.find(
    (i) => i.equippedSpecies === species && i.equipSlot === slot,
  );
  const next = items.find((i) => i.id === id);
  return items.map((i) => {
    if (i === next) return { ...i, equippedSpecies: species, equipSlot: slot };
    if (i === old)
      return {
        ...i,
        equippedSpecies: next?.equippedSpecies ?? null,
        equipSlot: next?.equipSlot ?? null,
      };
    return i;
  });
}

export function demoEquipment(): EquipmentStore {
  const makeCopy = (code: string, id: string): GearItem | undefined => {
    const definition = equipmentDefinition(code);
    if (!definition) return;
    return {
      id,
      itemCode: code,
      name: definition.name,
      equipSlot: null,
      equippedSpecies: null,
      level: 0,
      baseBonus: { ...definition.bonus },
      bonus: { ...definition.bonus },
    };
  };
  let items = starterGear.map((code, i) => makeCopy(code, String(i))!);
  for (const position of (
    sessionStorage.getItem("gemora.preview.gear") ?? ""
  ).split(",")) {
    const [id, species, slot] = position.split(":");
    if (
      items.some((i) => i.id === id) &&
      Object.prototype.hasOwnProperty.call(SPECIES, species) &&
      ["1", "2", "3"].includes(slot)
    )
      items = previewEquip(items, species as Species, Number(slot), id);
  }
  const key = "gemora.preview.inventory.v1";
  let stones = 0;
  let scales = 0;
  let trialSets: string[] = [];
  let converted = false;
  // Upgrade old sessions after restoring their equipment assignments.
  const saved = sessionStorage.getItem(key);
  if (saved) {
    try {
      const state = JSON.parse(saved);
      if (Array.isArray(state.items) && Number.isSafeInteger(state.stones)) {
        items = state.items.map((item: GearItem) => {
          const code = currentGearCode(item.itemCode);
          if (code === item.itemCode) return item;
          converted = true;
          const gear = equipmentDefinition(code)!;
          return {
            ...item,
            itemCode: code,
            name: gear.name,
            baseBonus: { ...gear.bonus },
            bonus: enhancedBonus(gear.bonus, item.level ?? 0),
          };
        });
        stones = state.stones;
        scales = state.scales ?? 0;
        if (Array.isArray(state.trialSets)) trialSets = state.trialSets;
      }
    } catch {
      /* An invalid preview save falls back to the starter set. */
    }
  }
  const persist = (gear = items, stoneBalance = stones) =>
    sessionStorage.setItem(
      key,
      JSON.stringify({ items: gear, stones: stoneBalance, scales, trialSets }),
    );
  if (converted) persist();
  // Developer-only fixtures never grant equipment to a signed-in account.
  if (import.meta.env.DEV) {
    const trial = new URLSearchParams(location.search).get("gearSet");
    const pieces = equipmentCatalog.filter((gear) => gear.set?.code === trial);
    const used = items.filter((item) => !item.equippedSpecies).length;
    if (
      trial &&
      pieces.length &&
      !trialSets.includes(trial) &&
      used + pieces.length <= bagCapacity.equipment
    ) {
      items.push(
        ...pieces.map((gear) => makeCopy(gear.code, crypto.randomUUID())!),
      );
      trialSets.push(trial);
      persist();
    }
  }
  return {
    list: async () => items,
    bagCount: () => items.filter((i) => !i.equippedSpecies).length,
    stones: () => stones,
    scales: () => scales,
    addStones(amount) {
      stones += amount;
      persist();
    },
    grantScale() {
      scales++;
      persist();
    },
    enhance(id, level) {
      const copy = items.find((item) => item.id === id);
      const recipe = upgradeRecipe(level);
      if (
        !copy ||
        (copy.level ?? 0) !== level ||
        !recipe ||
        stones < recipe.stones ||
        scales < recipe.scales
      )
        throw new Error("Check the equipment level and materials.");
      copy.baseBonus ??= { ...copy.bonus };
      copy.level = recipe.next;
      copy.bonus = enhancedBonus(copy.baseBonus, copy.level);
      stones -= recipe.stones;
      scales -= recipe.scales;
      persist();
    },
    addRewards(codes) {
      for (const code of codes) {
        const item = makeCopy(code, crypto.randomUUID());
        if (item) items.push(item);
      }
      persist();
    },
    dismantle(id, amount) {
      const copy = items.find(
        (item) => item.id === id && !item.equippedSpecies,
      );
      if (!copy) throw new Error("Choose an unequipped item.");
      items = items.filter((item) => item.id !== id);
      stones += amount;
      persist();
    },
    dismantleBatch(selection, usedItemSlots) {
      const levels = new Map(
        selection.map(({ itemId, expectedLevel }) => [itemId, expectedLevel]),
      );
      if (
        !selection.length ||
        selection.length > bagCapacity.equipment ||
        levels.size !== selection.length
      )
        throw new ApiError(400, "Choose different equipment copies.");
      const copies = items.filter((item) => levels.has(item.id));
      if (
        copies.length !== levels.size ||
        copies.some(
          (copy) =>
            copy.equippedSpecies ||
            (copy.level ?? 0) !== levels.get(copy.id) ||
            !salvageYield(copy.itemCode),
        )
      )
        throw new ApiError(
          409,
          "Equipment changed. Review the selection again.",
          "DISMANTLE_SELECTION_CHANGED",
        );
      if (!stones && usedItemSlots >= bagCapacity.items)
        throw new ApiError(
          409,
          "Items bag is full. Use an item stack to free a slot.",
          "ITEM_BAG_FULL",
        );
      const amount = copies.reduce(
        (total, copy) => total + salvageYield(copy.itemCode),
        0,
      );
      const remaining = items.filter((item) => !levels.has(item.id));
      persist(remaining, stones + amount);
      items = remaining;
      stones += amount;
      return amount;
    },
    replace: (next) => {
      items = next;
      persist();
      sessionStorage.setItem(
        "gemora.preview.gear",
        items
          .filter((i) => i.equippedSpecies)
          .map((i) => [i.id, i.equippedSpecies, i.equipSlot].join(":"))
          .join(","),
      );
      return items;
    },
  };
}
