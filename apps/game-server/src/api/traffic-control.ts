import { HttpException, Injectable, Module, OnModuleDestroy, SetMetadata } from '@nestjs/common';

const minute = 60_000;
const maxKeys = 10_000;
const accountPolicies = {
  read: { perMinute: 120, burst: 15 },
  summon: { perMinute: 12, burst: 2 },
  forge: { perMinute: 60, burst: 5 },
  exchange: { perMinute: 60, burst: 5 },
  growth: { perMinute: 60, burst: 5 },
  claim: { perMinute: 30, burst: 10 },
  pveStart: { perMinute: 20, burst: 3 },
  pveComplete: { perMinute: 10, burst: 2 },
  adminReadiness: { perMinute: 6, burst: 2 },
} as const;

export const ACCOUNT_LIMIT = Symbol('ACCOUNT_LIMIT');
export type AccountPolicy = keyof typeof accountPolicies;
export const AccountLimit = (policy: AccountPolicy) => SetMetadata(ACCOUNT_LIMIT, policy);
type IpLimitScope = 'ip' | 'auth' | 'email';

export class RateLimitError extends HttpException {
  constructor(readonly retryAfterSeconds: number, readonly scope: IpLimitScope | 'account' | 'capacity') {
    super({ code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' }, 429);
  }
}

@Injectable()
export class TrafficControl implements OnModuleDestroy {
  private readonly windows = new Map<string, { count: number; until: number }>();
  private readonly accounts = new Map<string, { tokens: number; updatedAt: number; until: number }>();
  private readonly timer = setInterval(() => this.prune(Date.now()), minute).unref();
  readonly observeAccounts: boolean;
  readonly ipPerMinute: number;

  constructor() {
    const mode = process.env.API_ACCOUNT_LIMIT_MODE ?? 'observe';
    if (mode !== 'observe' && mode !== 'enforce') {
      throw new Error('API_ACCOUNT_LIMIT_MODE must be observe or enforce.');
    }
    this.observeAccounts = mode === 'observe';
    const limit = process.env.API_IP_REQUESTS_PER_MINUTE ?? '180';
    if (!/^[1-9]\d{0,5}$/.test(limit)) throw new Error('Invalid API_IP_REQUESTS_PER_MINUTE.');
    this.ipPerMinute = Number(limit);
  }

  private prune(now: number): void {
    for (const [key, window] of this.windows) if (window.until <= now) this.windows.delete(key);
    for (const [key, bucket] of this.accounts) if (bucket.until <= now) this.accounts.delete(key);
  }

  onModuleDestroy(): void { clearInterval(this.timer); }

  limit(scope: IpLimitScope, identity: string, max: number, duration: number): void {
    const key = `${scope}:${identity}`;
    const now = Date.now();
    let window = this.windows.get(key);
    if (!window || window.until <= now) {
      if (this.windows.size >= maxKeys) this.prune(now);
      if (this.windows.size >= maxKeys) throw new RateLimitError(60, 'capacity');
      window = { count: 0, until: now + duration };
      this.windows.set(key, window);
    }
    if (window.count >= max) throw new RateLimitError(Math.ceil((window.until - now) / 1000), scope);
    window.count++;
  }

  /** Return seconds until the next token is available. A full bucket can be discarded. */
  accountWait(policy: AccountPolicy, userId: string): number {
    const { perMinute, burst } = accountPolicies[policy];
    const interval = minute / perMinute;
    const key = `${policy}:${userId}`;
    const now = Date.now();
    let bucket = this.accounts.get(key);
    if (!bucket || bucket.until <= now) {
      // Keep authenticated traffic from exhausting the IP/auth counter storage.
      if (this.accounts.size >= maxKeys) this.prune(now);
      if (this.accounts.size >= maxKeys) return 60;
      bucket = { tokens: burst, updatedAt: now, until: now };
      this.accounts.set(key, bucket);
    }
    const tokens = Math.min(burst, bucket.tokens + Math.max(0, now - bucket.updatedAt) / interval);
    if (tokens < 1) return Math.ceil((1 - tokens) * interval / 1000);
    bucket.tokens = tokens - 1;
    bucket.updatedAt = now;
    bucket.until = now + (burst - bucket.tokens) * interval;
    return 0;
  }
}

// Imported by both the HTTP layer and AuthModule so every guard shares one store per app.
@Module({ providers: [TrafficControl], exports: [TrafficControl] })
export class TrafficModule {}
