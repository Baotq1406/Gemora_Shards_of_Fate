import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { AdminController } from "./admin.controller.js";
import { AdminGuard } from "./admin.guard.js";
import { AdminPlayersService } from "./admin-players.service.js";

@Module({ imports: [AuthModule], controllers: [AdminController], providers: [AdminGuard, AdminPlayersService] })
export class AdminModule {}
