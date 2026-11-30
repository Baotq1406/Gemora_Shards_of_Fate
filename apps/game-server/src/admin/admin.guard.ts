import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import type { AuthenticatedRequest } from "../auth/session.guard.js";

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { auth } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    // SessionGuard loads the current account from PostgreSQL on every request.
    if (auth?.user.role !== 'ADMIN') throw new ForbiddenException('Administrator access is required.');
    return true;
  }
}
