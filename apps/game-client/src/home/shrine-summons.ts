import {
  drawShrineReward,
  equipmentRoomError,
  advanceShrineGuarantee,
  shrineRules,
  shrineVersion,
  type SummonPayment,
} from "@gemora/game-core/economy";
import { spendPreviewTickets } from "../campaign/woods-demo";
import { duplicateSeals } from "@gemora/game-core/shop";
import type { PetSpecies } from "@gemora/game-core/catalog";
import { ApiError } from "../api/http";
import {
  players,
  type Economy,
  type SummonBatch,
  type SummonHistory,
  type SummonPull,
} from "../api/players";

type Count = 1 | 10;
type Guarantee = Pick<
  Economy["banner"],
  "pullsSince4Plus" | "pullsSince5" | "fiveWithin"
>;

export interface ShrineSummons {
  mode: "account" | "preview";
  draw(
    count: Count,
    signal: AbortSignal,
    resumeKey?: string,
    payment?: SummonPayment,
  ): Promise<SummonBatch>;
  history(after?: string): Promise<SummonHistory>;
  guarantee(): Guarantee | undefined;
  pending?(): PendingDraw | undefined;
}

type PendingDraw = { count: Count; key: string; payment?: SummonPayment };

function readPending(storageKey: string): PendingDraw | undefined {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (raw) {
      const draw = JSON.parse(raw);
      if (
        (draw?.count === 1 || draw?.count === 10) &&
        typeof draw.key === "string" &&
        (draw.payment === undefined ||
          draw.payment === "eggs" ||
          draw.payment === "tickets")
      )
        return draw;
    }
  } catch {
    // History remains readable when the browser disallows tab storage.
  }
}

/** Keep only the unfinished request in this tab. Ownership, pity and receipts belong to the account. */
export function accountSummons(
  profileId: string,
  updateEconomy: <T>(action: () => Promise<T>) => Promise<T>,
  guarantee: () => Economy["banner"] | undefined,
  refreshSession: () => Promise<void>,
): ShrineSummons {
  const storageKey = `gemora.summon.pending.${profileId}`;
  async function withSession<T>(action: () => Promise<T>) {
    try {
      return await action();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401)
        await refreshSession();
      throw error;
    }
  }
  return {
    mode: "account",
    guarantee,
    history: (after) => withSession(() => players.summonHistory(after)),
    pending: () => readPending(storageKey),
    async draw(count, signal, resumeKey, payment = "eggs") {
      const batch = await withSession(() =>
        updateEconomy(async () => {
          const pending = readPending(storageKey);
          if (resumeKey && pending?.key !== resumeKey)
            throw new ApiError(
              409,
              "This request is no longer pending. Check Summon history.",
            );
          const version = guarantee()?.version;
          if (!pending && version && version !== shrineVersion)
            throw new ApiError(
              409,
              "The Shrine has changed. Reload before summoning.",
            );
          const draw = pending ?? {
            count,
            key: crypto.randomUUID(),
            payment,
          };
          if (
            draw.count !== count ||
            (!resumeKey && (draw.payment ?? "eggs") !== payment)
          )
            throw new ApiError(
              409,
              `Resume Summon x${draw.count} to recover your result.`,
            );
          try {
            sessionStorage.setItem(storageKey, JSON.stringify(draw));
          } catch {
            throw new ApiError(
              0,
              "Enable browser storage to resume interrupted summons.",
            );
          }
          try {
            return await players.summon(count, draw.key, draw.payment);
          } catch (error) {
            // Only a definitive refusal from the write releases the key. A failed home read
            // after a committed draw must still replay that receipt on the next attempt.
            if (
              error instanceof ApiError &&
              (error.status === 400 || error.status === 409)
            )
              sessionStorage.removeItem(storageKey);
            throw error;
          }
        }),
      );
      // Closing or remounting the shrine while a request is in flight keeps Resume available.
      if (!signal.aborted) sessionStorage.removeItem(storageKey);
      return batch;
    },
  };
}

/** The explicit developer preview has no account and never calls economy endpoints. */
export function previewSummons(
  initial: PetSpecies[],
  bagCount: () => number,
  store: (pulls: SummonPull[]) => void,
): ShrineSummons & { owned: Set<PetSpecies> } {
  const owned = new Set(initial);
  const batches: SummonBatch[] = [];
  let counters: Guarantee = {
    pullsSince4Plus: 0,
    pullsSince5: 0,
    fiveWithin: shrineRules.fiveWithin,
  };
  return {
    mode: "preview",
    owned,
    guarantee: () => counters,
    history: async () => ({ batches, nextCursor: null }),
    async draw(count, _signal, _resumeKey, payment) {
      const message = equipmentRoomError(bagCount(), count);
      if (message) throw new ApiError(409, message, "EQUIPMENT_BAG_FULL");
      if (payment === "tickets" && !spendPreviewTickets(count))
        throw new ApiError(
          409,
          "Not enough summon tickets.",
          "INSUFFICIENT_ITEMS",
        );
      const pulls = Array.from({ length: count }, () => {
        const reward = drawShrineReward(
          counters.pullsSince4Plus,
          counters.pullsSince5,
          counters.fiveWithin,
          (limit) => Math.floor(Math.random() * limit),
        );
        counters = advanceShrineGuarantee(counters, reward);
        const duplicate = !!reward.species && owned.has(reward.species);
        if (reward.species) owned.add(reward.species);
        return {
          stars: reward.stars,
          species: reward.species ?? null,
          itemCode: reward.itemCode ?? null,
          duplicate,
          shardsGranted: duplicate ? duplicateSeals[reward.stars] : 0,
        };
      });
      const batch = {
        id: String(batches.length + 1),
        createdAt: new Date().toISOString(),
        pulls,
      };
      store(pulls);
      batches.unshift(batch);
      return batch;
    },
  };
}
