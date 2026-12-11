import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable, SetMetadata } from "@nestjs/common";
import type { Request, Response } from "express";
import { createHash, randomBytes } from "node:crypto";
import { AuthSettings } from "./auth.settings.js";
import { requestIp } from "../api/request-traffic.js";
import { TrafficControl } from "../api/traffic-control.js";

export const SESSION_COOKIE = 'gemora_session';
export const OAUTH_COOKIE = 'gemora_oauth';
const ADMIN_ORIGIN_ALLOWED = Symbol('ADMIN_ORIGIN_ALLOWED');
export const AllowAdminOrigin = () => SetMetadata(ADMIN_ORIGIN_ALLOWED, true);
const AUTH_LIMIT = Symbol('AUTH_LIMIT');
export const LimitAuth = (checkEmail = false) => SetMetadata(AUTH_LIMIT, { checkEmail });
export const randomToken = () => randomBytes(32).toString('hex');
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');

// Accept only the exact token format issued by this server, with no decoding ambiguity.
export function readToken(req: Request, name = SESSION_COOKIE): string | undefined {
  const values = (req.headers.cookie || '').split(';').map(v => v.trim()).filter(v => v.startsWith(name + '='));
  if (values.length !== 1) return undefined;
  const value = values[0]!.slice(name.length + 1);
  return /^[a-f0-9]{64}$/.test(value) ? value : undefined;
}
export function setToken(res: Response, settings: AuthSettings, name: string, value: string, maxAge: number): void {
  res.cookie(name, value, { httpOnly: true, secure: settings.secure, sameSite: 'lax', path: '/', maxAge });
}
export function clearToken(res: Response, settings: AuthSettings, name: string): void {
  res.clearCookie(name, { httpOnly: true, secure: settings.secure, sameSite: 'lax', path: '/' });
}

@Injectable()
export class AuthSecurity implements CanActivate {
  constructor(
    @Inject(AuthSettings) private readonly settings: AuthSettings,
    @Inject(TrafficControl) private readonly traffic: TrafficControl,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    const handler = context.getHandler();
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!['GET', 'HEAD'].includes(req.method)) {
      // Exact Origin + JSON-only writes block browser CSRF; never infer origin from Host.
      const fromAdmin = req.headers.origin === this.settings.adminOrigin &&
        Reflect.getMetadata(ADMIN_ORIGIN_ALLOWED, handler) === true;
      if ((req.headers.origin !== this.settings.origin && !fromAdmin) || !req.is('application/json')) {
        throw new ForbiddenException('Invalid request origin.');
      }
    }
    const policy = Reflect.getMetadata(AUTH_LIMIT, handler) as { checkEmail: boolean } | undefined;
    if (policy) {
      this.traffic.limit('auth', requestIp(req), 40, 900_000);
      if (policy.checkEmail && typeof req.body?.email === 'string') {
        const email = req.body.email.slice(0, 300).trim().toLowerCase();
        this.traffic.limit('email', digest(email), 10, 900_000);
      }
    }
    return true;
  }
}
