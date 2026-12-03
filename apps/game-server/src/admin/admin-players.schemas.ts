import { object } from "../api/api-contracts.js";

const text = { type: "string" } as const;
const uuid = { ...text, format: "uuid" };
const date = { ...text, format: "date-time" };
const nullableText = { ...text, nullable: true };
const integer = { type: "integer" } as const;
const status = { ...text, enum: ["ACTIVE", "LOCKED"] };
const characterState = { ...text, enum: ["READY", "NEEDS_PROFILE"] };
export const adminPlayersResponse = object({
  items: { type: "array", maxItems: 25, items: object({
    userId: uuid, maskedEmail: text, status, createdAt: date, characterState, playerName: nullableText,
  }) },
  nextCursor: nullableText,
});
export const adminPlayerProfileResponse = object({
  account: object({ userId: uuid, email: { ...text, format: "email" }, status, createdAt: date, updatedAt: date, characterState }),
  character: { ...object({
    profileId: uuid, playerName: text, avatarKey: text, onboardingCompletedAt: date, openingCleared: integer,
    pets: { type: "array", items: object({ species: text, level: integer, slot: { ...integer, nullable: true } }) },
    equipment: { type: "array", items: object({
      id: uuid, itemCode: text, name: text, equippedSpecies: nullableText, equipSlot: { ...integer, nullable: true },
    }) },
    gachaEggs: integer,
    wallets: { type: "array", minItems: 1, maxItems: 1, items: object({
      currencyCode: { ...text, enum: ["GOLD"] }, balance: { ...integer, nullable: true },
    }) },
  }), nullable: true },
});
