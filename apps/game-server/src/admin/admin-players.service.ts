import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { AdminPlayerProfileResponse, AdminPlayersQuery, AdminPlayersResponse } from "@gemora/shared-types";
import { PrismaService } from "../database/prisma.service.js";
import { eggItemCode } from "@gemora/game-core/economy";
import { Prisma } from "../generated/prisma/client.js";
import { emailInput } from "../auth/auth.validation.js";

const uuidPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const readyProfile: Prisma.PlayerProfileWhereInput = {
  onboardingCompletedAt: { not: null }, playerName: { not: null }, avatarKey: { not: null },
};
type Cursor = { version: 1; createdAt: string; userId: string };

function decodeCursor(value: string): Cursor {
  try {
    if (value.length > 400 || !/^[\w-]+$/.test(value)) throw new Error();
    const json = Buffer.from(value, "base64url").toString("utf8");
    if (Buffer.from(json).toString("base64url") !== value) throw new Error();
    const cursor = JSON.parse(json) as Cursor;
    if (!cursor || cursor.version !== 1 || typeof cursor.createdAt !== "string" ||
      typeof cursor.userId !== "string" || !uuidPattern.test(cursor.userId) ||
      new Date(cursor.createdAt).toISOString() !== cursor.createdAt) throw new Error();
    return cursor;
  } catch {
    throw new BadRequestException("Invalid page cursor. Return to the first page.");
  }
}

export function playerId(value: string): string {
  if (!uuidPattern.test(value)) throw new BadRequestException("A valid account ID is required.");
  return value.toLowerCase();
}

@Injectable()
export class AdminPlayersService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  async list(raw: Record<string, unknown>): Promise<AdminPlayersResponse> {
    for (const [key, value] of Object.entries(raw)) {
      if (!["q", "status", "character", "cursor"].includes(key) || typeof value !== "string") {
        throw new BadRequestException("Invalid player search parameters.");
      }
    }
    const query = raw as AdminPlayersQuery;
    const q = (query.q ?? "").trim();
    if (q.length > 254 || /[\p{Cc}\p{Cf}]/u.test(q)) throw new BadRequestException("Invalid search text.");
    if (query.status !== undefined && !["ACTIVE", "LOCKED"].includes(query.status)) {
      throw new BadRequestException("Invalid account status.");
    }
    if (query.character !== undefined && !["READY", "NEEDS_PROFILE"].includes(query.character)) {
      throw new BadRequestException("Invalid character status.");
    }
    const filters: Prisma.UserWhereInput[] = [{ role: "PLAYER" }];
    if (query.status) filters.push({ status: query.status });
    if (query.character === "READY") filters.push({ profile: { is: readyProfile } });
    if (query.character === "NEEDS_PROFILE") filters.push({ NOT: { profile: { is: readyProfile } } });
    if (uuidPattern.test(q)) {
      filters.push({ id: q.toLowerCase() });
    } else if (q.includes("@")) {
      filters.push({ normalizedEmail: emailInput(q) });
    } else if (q) {
      // Match onboarding's PostgreSQL Unicode/case rules, and treat LIKE
      // metacharacters literally so a player named QA_Bao remains searchable.
      const name = q.normalize("NFC").replace(/ +/g, " ");
      const [normalized] = await this.db.$queryRaw<{ key: string }[]>
        `SELECT lower(normalize(${name}, NFC) COLLATE "pg_catalog"."pg_c_utf8") AS key`;
      const literal = normalized!.key.replace(/[\\%_]/g, "\\$&");
      filters.push({ profile: { is: { AND: [readyProfile, { normalizedPlayerName: { contains: literal } }] } } });
    }
    if (query.cursor !== undefined) {
      const cursor = decodeCursor(query.cursor);
      const time = new Date(cursor.createdAt);
      // Keyset pagination is independent of whether the boundary account still exists.
      filters.push({ OR: [
        { createdAt: { lt: time } },
        { createdAt: time, id: { lt: cursor.userId } },
      ] });
    }
    const rows = await this.db.user.findMany({
      where: { AND: filters }, take: 26,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, normalizedEmail: true, status: true, createdAt: true,
        profile: { select: { playerName: true, avatarKey: true, onboardingCompletedAt: true } } },
    });
    const last = rows[24];
    return {
      items: rows.slice(0, 25).map(row => {
        const ready = !!(row.profile?.onboardingCompletedAt && row.profile.playerName && row.profile.avatarKey);
        const [local, domain] = row.normalizedEmail.split("@");
        return {
          userId: row.id, maskedEmail: `${local!.slice(0, 1)}***@${domain}`,
          status: row.status, createdAt: row.createdAt.toISOString(),
          characterState: ready ? "READY" : "NEEDS_PROFILE",
          playerName: ready ? row.profile!.playerName : null,
        };
      }),
      nextCursor: rows.length > 25
        ? Buffer.from(JSON.stringify({ version: 1, createdAt: last!.createdAt.toISOString(), userId: last!.id })).toString("base64url")
        : null,
    };
  }

  async profile(value: string): Promise<AdminPlayerProfileResponse> {
    const userId = playerId(value);
    return this.db.$transaction(async tx => {
      // Enforce this boundary at the database too. Legacy missing grants must
      // stay missing when support staff inspect a profile.
      await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
      const row = await tx.user.findFirst({
        where: { id: userId, role: "PLAYER" },
        select: { id: true, normalizedEmail: true, status: true, createdAt: true, updatedAt: true,
          profile: { select: {
            id: true, playerName: true, avatarKey: true, onboardingCompletedAt: true, openingCleared: true,
            pets: { orderBy: { species: "asc" }, select: { species: true, level: true, slot: true } },
            equipment: { orderBy: { id: "asc" }, select: { id: true, itemCode: true, equippedSpecies: true, equipSlot: true,
              definition: { select: { item: { select: { name: true } } } },
            } },
            wallets: { select: { currencyCode: true, balance: true } },
            inventory: { where: { itemCode: eggItemCode }, select: { quantity: true } },
          } },
        },
      });
      if (!row) throw new NotFoundException("Player account not found.");
      const p = row.profile;
      const ready = !!(p?.onboardingCompletedAt && p.playerName && p.avatarKey);
      return {
        account: {
          userId: row.id, email: row.normalizedEmail, status: row.status,
          createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
          characterState: ready ? "READY" : "NEEDS_PROFILE",
        },
        character: ready ? {
          profileId: p!.id, playerName: p!.playerName!, avatarKey: p!.avatarKey!,
          onboardingCompletedAt: p!.onboardingCompletedAt!.toISOString(), openingCleared: p!.openingCleared,
          pets: p!.pets,
          equipment: p!.equipment.map(({ definition, ...item }) => ({ ...item, name: definition.item.name })),
          wallets: [{ currencyCode: "GOLD", balance: p!.wallets[0]?.balance ?? null }],
          gachaEggs: p!.inventory[0]?.quantity ?? 0,
        } : null,
      };
    }, { isolationLevel: "RepeatableRead" });
  }
}
