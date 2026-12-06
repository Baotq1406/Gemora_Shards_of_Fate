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
  {
    code: "FANG_CHARM",
    name: "Fang Charm",
    art: "fang-charm",
    group: "Equipment",
    use: "4★ equipment",
    price: 60,
    amount: 1,
  },
  {
    code: "PRISM_RELIC",
    name: "Prism Relic",
    art: "prism-relic",
    group: "Equipment",
    use: "5★ equipment",
    price: 150,
    amount: 1,
  },
];
