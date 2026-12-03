import { Injectable } from "@nestjs/common";
import type { OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { databaseUrl } from "../config.js";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({
      adapter: new PrismaPg({
        connectionString: databaseUrl(),
        max: 5,
        connectionTimeoutMillis: 5000,
        query_timeout: 5000,
      }),
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async checkEconomySchema(): Promise<void> {
    // Resolve version-specific columns so readiness catches unapplied economy migrations.
    await this.$queryRaw`
      SELECT "OwnedEquipment"."level", "DailyClaim"."cycleDay", "SummonPull"."itemCode", "PlayerBannerState"."legacyFiveGuarantee"
      FROM "PlayerWallet", "ItemDefinition", "InventoryStack", "EconomyTransaction",
        "EquipmentDefinition", "OwnedEquipment", "BattleStart", "EconomyEntry", "DailyClaim", "PlayerBannerState", "SummonPull", "PlayerMail", "MailAttachment"
      WHERE false
      LIMIT 0
    `;
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
