import { Injectable } from "@nestjs/common";
import type { OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { databaseUrl } from "../config.js";

class PrismaPgWithSerialTransactions extends PrismaPg {
  override async connect() {
    const adapter = await super.connect();
    const startTransaction = adapter.startTransaction.bind(adapter);
    adapter.startTransaction = async (isolationLevel) => {
      const tx = await startTransaction(isolationLevel);
      // Prisma can load multiple relations concurrently on the transaction's
      // single connection. Queue those calls before they reach node-postgres.
      let pending = Promise.resolve();
      function serialize<Args extends unknown[], Result>(operation: (...args: Args) => Promise<Result>) {
        return (...args: Args): Promise<Result> => {
          const result = pending.then(() => operation(...args));
          // A failed query must still allow Prisma to roll back and release the connection.
          pending = result.then(() => undefined, () => undefined);
          return result;
        };
      }

      tx.queryRaw = serialize(tx.queryRaw.bind(tx));
      tx.executeRaw = serialize(tx.executeRaw.bind(tx));
      tx.commit = serialize(tx.commit.bind(tx));
      tx.rollback = serialize(tx.rollback.bind(tx));
      return tx;
    };
    return adapter;
  }
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({
      adapter: new PrismaPgWithSerialTransactions({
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
      SELECT "OwnedPet".exp, "OwnedPet"."levelCap", "OwnedEquipment"."level", "DailyClaim"."cycleDay", "SummonPull"."itemCode", "PlayerBannerState"."legacyFiveGuarantee",
        "EquipmentDefinition"."pieceType", "EquipmentSet"."effectKey", "CampaignStageProgress"."bestStars", "CampaignRewardReceipt"."pending"
      FROM "OwnedPet", "PlayerWallet", "ItemDefinition", "InventoryStack", "EconomyTransaction",
        "EquipmentDefinition", "EquipmentSet", "OwnedEquipment", "BattleStart", "EconomyEntry", "DailyClaim", "PlayerBannerState", "SummonPull", "PlayerMail", "MailAttachment",
        "CampaignStageProgress", "CampaignRewardReceipt"
      WHERE false
      LIMIT 0
    `;
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
