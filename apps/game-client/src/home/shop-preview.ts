// These balances belong to one mounted lobby preview and never enter the account wallet.
export function createShopPreview() {
  return {
    gold: 350,
    shards: 80,
    materials: { ore: 1, shard: 8 },
    stacks: new Map<string, number>([["RAINBOW_GACHA_EGG", 120]]),
  };
}
