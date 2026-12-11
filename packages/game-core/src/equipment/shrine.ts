import { equipmentCatalog, equipmentPieceTypes, type EquipmentStars } from "./catalog.ts";

// Pin each release to an explicit set list. Adding art or a future set never dilutes a live banner.
export const shrineVersion = "prism-shrine-v6";
const release = {
  3: ["COPPERTRAIL", "SKYHIDE", "BUDSCOUT", "SHELLSKIP", "CINDERPATCH", "CLOUDTUFT"],
  4: ["TIDEGUARD", "VERDANT_SENTINEL", "HONEYBLOOM", "FROSTFIN"],
  5: ["PRISM_WARDEN", "ECLIPSE_REGENT", "SUNFORGE_SOVEREIGN"],
} as const;

function tier(stars: EquipmentStars) {
  const codes = release[stars].flatMap(set =>
    equipmentPieceTypes.map(piece => {
      const matches = equipmentCatalog.filter(item =>
        item.set?.code === set && item.stars === stars && item.piece === piece);
      if (matches.length !== 1) throw new Error("Invalid Shrine piece: " + set + "/" + piece);
      return matches[0]!.code;
    }),
  );
  if (!codes.length || new Set(codes).size !== codes.length)
    throw new Error("Empty or duplicated Shrine tier: " + stars);
  return Object.freeze(codes);
}

export const shrineEquipment = { 3: tier(3), 4: tier(4), 5: tier(5) } as const;

// Only translate owned copies and new grants. Historical receipts keep their original codes.
const replacements = new Map([
  ["FANG_CHARM", "FROSTFIN_CREST"],
  ["WIND_FEATHER", "CLOUDTUFT_BRACER"],
  ["RUBY_LENS", "FROSTFIN_BRACER"],
  ["VITAL_SEED", "BUDSCOUT_COLLAR"],
  ["PRISM_RELIC", "SUNFORGE_SOVEREIGN_COLLAR"],
]);
export const currentGearCode = (code: string) => replacements.get(code) ?? code;

// Keep preview IDs stable: older tabs identify these four starter copies by array position.
export const starterGear = ["FROSTFIN_CREST", "CLOUDTUFT_BRACER", "FROSTFIN_BRACER", "BUDSCOUT_COLLAR"] as const;
