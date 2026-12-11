import { Module } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { AuthSettings } from "./auth.settings.js";
import { AuthSecurity } from "./auth.security.js";
import { GoogleProvider } from "./google.provider.js";
import { SessionGuard } from "./session.guard.js";
import { TrafficModule } from "../api/traffic-control.js";

@Module({
  imports: [TrafficModule],
  controllers: [AuthController],
  providers: [PrismaService, AuthService, AuthSettings, AuthSecurity, GoogleProvider, SessionGuard],
  exports: [PrismaService, AuthService, AuthSettings, SessionGuard, AuthSecurity, TrafficModule],
})
export class AuthModule {}
