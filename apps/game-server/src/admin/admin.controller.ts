import { Controller, Get, Inject, Param, Query, Req, UseGuards } from "@nestjs/common";
import { ApiParam, ApiQuery, ApiTags } from "@nestjs/swagger";
import { ApiContract, object } from "../api/api-contracts.js";
import { AuthSecurity } from "../auth/auth.security.js";
import { SessionGuard, type AuthenticatedRequest } from "../auth/session.guard.js";
import { AdminGuard } from "./admin.guard.js";
import { AdminPlayersService } from "./admin-players.service.js";
import { adminPlayersResponse, adminPlayerProfileResponse } from "./admin-players.schemas.js";
import { AccountLimit } from "../api/traffic-control.js";
import { PrismaService } from "../database/prisma.service.js";
import { checkReadiness, readinessSchema } from "../health.controller.js";

@Controller('admin')
@ApiTags('Admin')
@UseGuards(AuthSecurity, SessionGuard, AdminGuard)
export class AdminController {
  constructor(
    @Inject(AdminPlayersService) private readonly players: AdminPlayersService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  @Get('health/ready')
  @AccountLimit('adminReadiness')
  @ApiContract('Kiểm tra database từ trang quản trị', { session: true, response: readinessSchema, errors: [401, 403, 429, 503] })
  ready() { return checkReadiness(this.prisma); }

  @Get('players')
  @ApiQuery({ name: 'q', required: false, description: 'Exact account UUID or email, or literal character name substring. Maximum 254 characters.' })
  @ApiQuery({ name: 'status', required: false, enum: ['ACTIVE', 'LOCKED'] })
  @ApiQuery({ name: 'character', required: false, enum: ['READY', 'NEEDS_PROFILE'] })
  @ApiQuery({ name: 'cursor', required: false, description: 'nextCursor from the previous response. Page size is 25.' })
  @ApiContract('Search player accounts', { session: true, response: adminPlayersResponse, errors: [400, 401, 403, 429] })
  list(@Query() query: Record<string, unknown>) { return this.players.list(query); }

  @Get('players/:userId')
  @ApiParam({ name: 'userId', format: 'uuid', description: 'User account ID, including accounts without a character.' })
  @ApiContract('Read a saved player profile', { session: true, response: adminPlayerProfileResponse, errors: [400, 401, 403, 404, 429] })
  profile(@Param('userId') userId: string) { return this.players.profile(userId); }

  @Get('me')
  @ApiContract('Xác minh phiên quản trị', {
    session: true,
    errors: [401, 403, 429],
    response: object({ admin: object({
      id: { type: 'string', format: 'uuid' },
      email: { type: 'string', format: 'email' },
      role: { type: 'string', enum: ['ADMIN'] },
    }) }),
  })
  me(@Req() req: AuthenticatedRequest) {
    const { id, normalizedEmail } = req.auth.user;
    return { admin: { id, email: normalizedEmail, role: 'ADMIN' as const } };
  }
}
