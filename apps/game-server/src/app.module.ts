import { Module } from "@nestjs/common";
import { AdminModule } from "./admin/admin.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { HealthController } from "./health.controller.js";
import { PlayersModule } from "./players/players.module.js";

@Module({ imports: [AuthModule, PlayersModule, AdminModule], controllers: [HealthController] })
export class AppModule {}
