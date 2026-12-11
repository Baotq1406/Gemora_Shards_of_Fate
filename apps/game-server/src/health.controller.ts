import { Controller, Get, Inject, NotFoundException, Req, ServiceUnavailableException } from "@nestjs/common";
import type { Request } from "express";
import { PrismaService } from "./database/prisma.service.js";
import { ApiTags } from '@nestjs/swagger';
import { ApiContract, object } from './api/api-contracts.js';
import { isDirectLoopback } from './api/request-traffic.js';

export const readinessSchema = object({
  status: { type: 'string', enum: ['ok'] },
  database: { type: 'string', enum: ['ready'] },
});

export async function checkReadiness(prisma: PrismaService): Promise<{ status: string; database: string }> {
  try {
    // Verify migrated tables as well as connectivity, without exposing rows.
    await prisma.$queryRaw`SELECT 1 FROM "User" LIMIT 0`;
    await prisma.$queryRaw`SELECT 1 FROM "PlayerProfile" LIMIT 0`;
    await prisma.$queryRaw`SELECT 1 FROM "AuthSession" LIMIT 0`;
    await prisma.$queryRaw`SELECT 1 FROM "AuthIdentity" LIMIT 0`;
    await prisma.checkEconomySchema();
    return { status: "ok", database: "ready" };
  } catch {
    throw new ServiceUnavailableException({
      code: "database_not_ready",
      message: "The database is not ready. Check the connection and migrations.",
    });
  }
}

@Controller("health")
@ApiTags('Health')
export class HealthController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get()
  @ApiContract('Kiểm tra server đang chạy', { response: object({ status: { type: 'string', enum: ['ok'] } }) })
  live(): { status: string } {
    return { status: "ok" };
  }

  @Get("ready")
  @ApiContract('Kiểm tra database sẵn sàng từ máy chủ', { response: readinessSchema, errors: [404, 429, 503] })
  ready(@Req() req: Request) {
    if (process.env.NODE_ENV === 'production' && !isDirectLoopback(req)) throw new NotFoundException();
    return checkReadiness(this.prisma);
  }
}
