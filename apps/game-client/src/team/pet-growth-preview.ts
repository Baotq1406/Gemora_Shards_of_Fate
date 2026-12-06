import { shopOffers } from "@gemora/game-core/shop";
import type { PetSpecies } from "@gemora/game-core/catalog";
import { smallExpBerryCode } from "@gemora/game-core/opening";
import {
  expBerries,
  initialGrowth,
  berryQuote,
  capCrystal,
  ascendPet,
  type PetGrowth,
} from "@gemora/game-core";
export {
  expBerries,
  initialGrowth,
  berryQuote,
  capCrystal,
  ascendPet,
  gainPetExp,
  expToNext,
  maxPetLevel,
  type PetGrowth,
} from "@gemora/game-core";
const key = "gemora.preview.pet-growth.v1";
interface DemoSave {
  pets: Partial<Record<PetSpecies, PetGrowth>>;
  stock: Record<string, number>;
}
function load(): DemoSave {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (saved?.pets && saved?.stock) return saved;
  } catch {
    /* A new preview can start without the prior session. */
  }
  return {
    pets: {},
    stock: Object.fromEntries(expBerries.map((b, i) => [b.code, [3, 2, 1][i]])),
  };
}
export const readDemoGrowth = (species: PetSpecies): PetGrowth =>
  load().pets[species] ?? { ...initialGrowth };
export function grantPreviewBerries(quantity: number) {
  const data = load();
  data.stock[smallExpBerryCode] =
    (data.stock[smallExpBerryCode] ?? 0) + quantity;
  sessionStorage.setItem(key, JSON.stringify(data));
}
export function createPreviewGrowth(stacks: Map<string, number>) {
  const data = load();
  const materials = shopOffers.filter((o) => o.group === "Pet growth");
  for (const item of materials)
    stacks.set(item.code, data.stock[item.code] ?? 0);
  const save = () => {
    data.stock = Object.fromEntries(
      materials.map((o) => [o.code, stacks.get(o.code) ?? 0]),
    );
    sessionStorage.setItem(key, JSON.stringify(data));
  };
  return {
    state: (pet: PetSpecies) => data.pets[pet] ?? { ...initialGrowth },
    count: (code: string) => stacks.get(code) ?? 0,
    save,
    use(pet: PetSpecies, quantities: number[]) {
      const state = data.pets[pet] ?? initialGrowth;
      const crystal =
        state.level === state.cap ? capCrystal(state.cap) : undefined;
      const cost = crystal
        ? [[crystal.code, 1] as const]
        : expBerries.map((b, i) => [b.code, quantities[i]] as const);
      const quote = berryQuote(state, quantities);
      if (
        (!crystal && !quote.allowed) ||
        cost.some(([id, n]) => (stacks.get(id) ?? 0) < n)
      )
        throw new Error("Check your selection and available materials.");
      const next = crystal ? ascendPet(state) : quote.after;
      for (const [id, n] of cost) stacks.set(id, (stacks.get(id) ?? 0) - n);
      data.pets[pet] = next;
      save();
    },
  };
}
export interface GrowthAccess {
  state(pet: PetSpecies): PetGrowth;
  count(code: string): number;
  use(pet: PetSpecies, quantities: number[]): void | Promise<void>;
}
export type PreviewGrowth = GrowthAccess;
