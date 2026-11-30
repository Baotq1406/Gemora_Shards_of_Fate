import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { ApiContract, object } from "../api/api-contracts.js";
import { AuthSecurity } from "../auth/auth.security.js";
import { SessionGuard, type AuthenticatedRequest } from "../auth/session.guard.js";
import { AdminGuard } from "./admin.guard.js";

@Controller('admin')
@ApiTags('Admin')
@UseGuards(AuthSecurity, SessionGuard, AdminGuard)
export class AdminController {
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
