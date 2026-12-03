import {
  SPECIES,
  enhancedBonus,
  type CombatStats,
  type Species,
  type EquipmentBonus,
} from "@gemora/game-core";
import type { GearItem } from "../api/players";

import { upgradeRecipe, shrineEquipment } from "@gemora/game-core/economy";

// Demo saves use display names, while the server uses uppercase item codes.
const shrineCodes = new Set<string>(Object.values(shrineEquipment).flat());
export function equipmentIcon(itemCode?: string) {
  const code = itemCode?.toUpperCase().replace(/ /g, "_");
  if (!code || !shrineCodes.has(code)) return "";
  const asset = code.toLowerCase().replace(/_/g, "-");
  return `<img class="gear-icon" src="/art/items/${asset}.webp" alt="">`;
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
  grantScale(): void;
  enhance(id: string, level: number): void;
  dismantle(id: string, amount: number): void;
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
  const bonus: EquipmentBonus = {
    atkFlat: 0,
    hpFlat: 0,
    speedFlat: 0,
    critRateBp: 0,
    critDamageBp: 0,
    dodgeRateBp: 0,
  };
  const samples: [string, Partial<EquipmentBonus>][] = [
    ["Fang Charm", { atkFlat: 20, critRateBp: 500 }],
    ["Wind Feather", { speedFlat: 12, dodgeRateBp: 300 }],
    ["Ruby Lens", { critDamageBp: 2500 }],
    ["Vital Seed", { hpFlat: 160 }],
  ];
  let items: GearItem[] = samples.map(([name, mod], i) => ({
    id: String(i),
    name,
    itemCode: name,
    equipSlot: null,
    equippedSpecies: null,
    bonus: { ...bonus, ...mod },
  }));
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
  // Upgrade old sessions after restoring their equipment assignments.
  const saved = sessionStorage.getItem(key);
  if (saved) {
    try {
      const state = JSON.parse(saved);
      if (Array.isArray(state.items) && Number.isSafeInteger(state.stones)) {
        items = state.items;
        stones = state.stones;
        scales = state.scales ?? 0;
      }
    } catch {
      /* An invalid preview save falls back to the starter set. */
    }
  }
  const persist = () =>
    sessionStorage.setItem(key, JSON.stringify({ items, stones, scales }));
  return {
    list: async () => items,
    bagCount: () => items.filter((i) => !i.equippedSpecies).length,
    stones: () => stones,
    scales: () => scales,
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
        const sample = samples.find(
          ([name]) => name.toUpperCase().replace(/ /g, "_") === code,
        );
        items.push({
          id: crypto.randomUUID(),
          itemCode: code,
          name: sample?.[0] ?? "Prism Relic",
          bonus: { ...bonus, ...(sample?.[1] ?? { atkFlat: 20, hpFlat: 160 }) },
          equipSlot: null,
          equippedSpecies: null,
        });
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
