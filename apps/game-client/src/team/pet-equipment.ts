import {
  SPECIES,
  type CombatStats,
  type Species,
  type EquipmentBonus,
} from "@gemora/game-core";
import type { GearItem } from "../api/players";

export interface EquipmentStore {
  list(): Promise<GearItem[]>;
  replace(items: GearItem[]): void;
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
  return {
    list: async () => items,
    replace: (next) => {
      items = next;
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
