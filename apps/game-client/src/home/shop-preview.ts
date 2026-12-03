import type { PetSpecies } from "@gemora/game-core/catalog";

export const materials = {
  ore: {
    art: "/art/items/iron-ore.webp",
    name: "Iron Ore",
    use: "Upgrade equipment at the Forge",
    price: 20,
  },
  shard: {
    art: "/art/items/crystal-shard.webp",
    name: "Crystal Shard",
    use: "Upgrade your companions",
    price: 35,
  },
};

export type Material = keyof typeof materials;
export const forgeOreCost = 2;
export const forgeGoldCost = 100;

// These balances belong to one mounted lobby preview and never enter the account wallet.
export function createShopPreview() {
  return {
    gold: 350,
    shards: 80,
    materials: { ore: 1, shard: 8 },
    owned: new Set<PetSpecies>(),
  };
}

export type ShopPreview = ReturnType<typeof createShopPreview>;
