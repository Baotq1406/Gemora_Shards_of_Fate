import { equipmentDefinition } from "./equipment/catalog.ts";
import { shrineEquipment } from "./equipment/shrine.ts";

/** Keep the original stack code so old summon receipts and players' seals retain their value. */
export const dragonSealCode = "MEMORY_SHARD";
export const duplicateSeals = { 3: 5, 4: 15, 5: 50 } as const;

export interface ShopOffer {
  code: string;
  name: string;
  art: string;
  group: "Forge" | "Summon" | "Pet growth" | "Equipment";
  use: string;
  price: number;
  amount: number;
  exp?: number;
}

function berry(size: string, exp: number, price: number): ShopOffer {
  return {
    code: "PET_EXP_BERRY_" + size.toUpperCase(),
    name: size + " EXP Berry",
    art: "pet-exp-berry-" + size.toLowerCase(),
    group: "Pet growth",
    exp,
    use: "+" + exp.toLocaleString("en-US") + " pet EXP per berry",
    price,
    amount: 1,
  };
}

function crystal(tier: string, cap: number, price: number): ShopOffer {
  return {
    code: "PET_CAP_CRYSTAL_" + cap,
    name: "Ascension Crystal " + tier,
    art: "pet-cap-crystal-" + cap,
    group: "Pet growth",
    use: "Opens Lv." + cap + " → " + (cap + 10),
    price,
    amount: 1,
  };
}

/** Prices apply to one bundle. Forge supplies cost gold, all other groups cost seals. */
export const shopOffers: readonly ShopOffer[] = [
  {
    code: "UPGRADE_STONE",
    name: "Upgrade Stone",
    art: "upgrade-stone",
    group: "Forge",
    use: "Enhance equipment at the Forge",
    price: 20,
    amount: 1,
  },
  {
    code: "RAINBOW_GACHA_EGG",
    name: "Rainbow Gacha Eggs",
    art: "rainbow-gacha-egg",
    group: "Summon",
    use: "10 eggs · 1 Shrine summon",
    price: 25,
    amount: 10,
  },
  berry("Small", 100, 3),
  berry("Medium", 500, 12),
  berry("Large", 2000, 40),
  crystal("I", 30, 15),
  crystal("II", 40, 40),
  crystal("III", 50, 80),
  // Each offer names one specific piece, so the existing exchange receipt is unambiguous.
  ...([4, 5] as const).flatMap(stars =>
    shrineEquipment[stars].map((code): ShopOffer => ({
      code,
      name: equipmentDefinition(code)!.name,
      art: code.toLowerCase().replace(/_/g, "-"),
      group: "Equipment",
      use: stars + "★ equipment",
      price: stars === 4 ? 60 : 150,
      amount: 1,
    })),
  ),
];
