import { CanActivate, ExecutionContext, Inject, Injectable } from "@nestjs/common";
import type { Request, Response } from "express";
import { AuthService, type AuthenticatedSession } from "./auth.service.js";
import { readToken } from "./auth.security.js";
import { ACCOUNT_LIMIT, type AccountPolicy, RateLimitError, TrafficControl } from "../api/traffic-control.js";

export interface AuthenticatedRequest extends Request { auth: AuthenticatedSession }
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(TrafficControl) private readonly traffic: TrafficControl,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    req.auth = await this.auth.current(readToken(req));
    const policy: AccountPolicy | undefined = Reflect.getMetadata(ACCOUNT_LIMIT, context.getHandler());
    if (policy) {
      const wait = this.traffic.accountWait(policy, req.auth.user.id);
      if (wait) {
        context.switchToHttp().getResponse<Response>().locals.accountLimit = policy;
        if (!this.traffic.observeAccounts || policy === 'adminReadiness') throw new RateLimitError(wait, 'account');
      }
    }
    return true;
  }
}
