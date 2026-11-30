import type { SymbolName } from "../app/icons";

export const avatars: {
  key: SymbolName;
  name: string;
  color: string;
  image?: string;
}[] = [
  {
    key: "gem",
    name: "Crystal dragon",
    color: "dragon",
    image: "/art/gemora-baby-dragon.webp",
  },
  {
    key: "moon",
    name: "Moon",
    color: "blue",
  },
  {
    key: "sun",
    name: "Sun",
    color: "gold",
  },
  {
    key: "leaf",
    name: "Leaf",
    color: "green",
  },
  {
    key: "gem",
    name: "Crystal",
    color: "violet",
  },
];
