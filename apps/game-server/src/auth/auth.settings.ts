import { Injectable } from "@nestjs/common";

function parseOrigin(value: string, setting: string): URL {
  const origin = new URL(value);
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password ||
      origin.pathname !== '/' || origin.search || origin.hash) throw new Error(`Invalid ${setting}.`);
  return origin;
}

@Injectable()
export class AuthSettings {
  readonly origin: string;
  readonly adminOrigin: string | null;
  readonly secure: boolean;
  readonly ttlMs: number;
  readonly google: { clientId: string; clientSecret: string; redirectUri: string } | null;

  constructor() {
    const origin = parseOrigin(process.env.APP_ORIGIN || "http://localhost:8080", "APP_ORIGIN");
    this.origin = origin.origin;
    this.secure = origin.protocol === 'https:';
    if (process.env.NODE_ENV === 'production' && !this.secure) throw new Error("HTTPS is required in production.");
    // Both frontends use the same session cookie policy. Production opts in explicitly.
    const adminValue = process.env.ADMIN_ORIGIN ??
      (origin.origin === 'http://localhost:8080' && process.env.NODE_ENV !== 'production' ? 'http://localhost:8081' : '');
    const adminOrigin = adminValue ? parseOrigin(adminValue, "ADMIN_ORIGIN") : null;
    if (adminOrigin && adminOrigin.protocol !== origin.protocol) {
      throw new Error("ADMIN_ORIGIN must use the same protocol as APP_ORIGIN.");
    }
    this.adminOrigin = adminOrigin?.origin ?? null;
    const days = Number(process.env.SESSION_TTL_DAYS || '7');
    if (!Number.isInteger(days) || days < 1 || days > 30) throw new Error("SESSION_TTL_DAYS must be between 1 and 30.");
    this.ttlMs = days * 86400000;
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI;
    this.google = clientId && clientSecret && redirectUri ? { clientId, clientSecret, redirectUri } : null;
    if (this.google) {
      const redirect = new URL(this.google.redirectUri);
      if (redirect.origin !== this.origin || redirect.pathname !== '/api/v1/auth/google/callback' ||
          redirect.search || redirect.hash || redirect.username || redirect.password) {
        throw new Error("The Google callback must match APP_ORIGIN and the configured path.");
      }
    }
  }
}
