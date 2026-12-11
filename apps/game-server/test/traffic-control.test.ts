import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UnauthorizedException } from '@nestjs/common';
import { ExpressAdapter, type NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { TrafficControl, RateLimitError } from '../src/api/traffic-control.js';
import { AppModule } from '../src/app.module.js';
import { AuthService } from '../src/auth/auth.service.js';
import { AuthSettings } from '../src/auth/auth.settings.js';
import { configureApp } from '../src/configure-app.js';
import { PrismaService } from '../src/database/prisma.service.js';

const origin = 'https://game.example.test';

test('fixed windows expire and account budgets refill independently', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const limits = new TrafficControl();
  try {
    limits.limit('ip', 'test', 1, 60_000);
    t.mock.timers.tick(41_500);
    assert.throws(() => limits.limit('ip', 'test', 1, 60_000), (error) =>
      error instanceof RateLimitError && error.retryAfterSeconds === 19 && error.scope === 'ip');
    t.mock.timers.tick(18_500);
    limits.limit('ip', 'test', 1, 60_000);
    assert.equal(limits.accountWait('summon', 'user'), 0);
    assert.equal(limits.accountWait('summon', 'user'), 0);
    assert.equal(limits.accountWait('summon', 'user'), 5);
    assert.equal(limits.accountWait('forge', 'user'), 0);
    assert.equal(limits.accountWait('summon', 'other-user'), 0);
    t.mock.timers.tick(5_000);
    assert.equal(limits.accountWait('summon', 'user'), 0);
    assert.equal(limits.accountWait('summon', 'user'), 5);
  } finally {
    limits.onModuleDestroy();
  }
});

async function withApi(
  env: Record<string, string>,
  run: (request: (path: string, init?: RequestInit) => Promise<Response>, checkCount: () => number) => Promise<void>,
): Promise<void> {
  const values = { NODE_ENV: 'production', API_DOCS_ENABLED: 'false', API_TRUSTED_PROXIES: '', API_IP_REQUESTS_PER_MINUTE: '180', API_ACCOUNT_LIMIT_MODE: 'observe', ...env };
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  Object.assign(process.env, values);
  let app: NestExpressApplication | undefined;
  let checks = 0;
  try {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService).useValue({
        $queryRaw: async () => { checks++; },
        checkEconomySchema: async () => { checks++; },
      })
      .overrideProvider(AuthSettings).useValue({ origin, secure: true, ttlMs: 60000, google: null })
      .overrideProvider(AuthService).useValue({
        current: async (token?: string) => {
          if (!token) throw new UnauthorizedException();
          return { user: {
            id: token.startsWith('c') ? 'second-user' : token.startsWith('d') ? 'admin' : 'first-user',
            role: token.startsWith('d') ? 'ADMIN' : 'PLAYER',
            profile: { id: 'profile', onboardingCompletedAt: new Date() },
          } };
        },
      }).compile();
    app = module.createNestApplication<NestExpressApplication>(new ExpressAdapter(), { logger: false });
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    await run((path, init) => fetch(base + '/api/v1' + path, init), () => checks);
  } finally {
    await app?.close();
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('all API routes share the IP budget before parsing and reject untrusted forwarded headers', async () => {
  await withApi({ API_IP_REQUESTS_PER_MINUTE: '2' }, async (request) => {
    const id = 'a'.repeat(32);
    const first = await request('/auth/providers', { headers: { 'X-Forwarded-For': '192.0.2.1', 'X-Request-ID': id } });
    assert.equal(first.status, 200);
    assert.notEqual(first.headers.get('x-request-id'), id);
    assert.equal((await request('/players/me/economy/mail/status', { headers: { 'X-Forwarded-For': '192.0.2.2' } })).status, 401);
    const blocked = await request('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
    assert.equal(blocked.status, 429);
    assert.equal((await blocked.json()).code, 'RATE_LIMITED');
    assert.ok(Number(blocked.headers.get('retry-after')) > 0);
    assert.ok(Number(blocked.headers.get('retry-after')) <= 60);
    assert.equal((await request('/health')).status, 200);
  });
});

const cookie = (token: string) => `gemora_session=${token.repeat(64)}`;

test('configured proxy supplies the client IP and only an admin can query proxied readiness', async () => {
  await withApi({ API_TRUSTED_PROXIES: '127.0.0.1', API_IP_REQUESTS_PER_MINUTE: '4' }, async (request, checks) => {
    const headers = { 'X-Forwarded-For': '192.0.2.7', 'X-Request-ID': 'f'.repeat(32) };
    const result = await request('/auth/providers', { headers });
    assert.equal(result.headers.get('x-request-id'), headers['X-Request-ID']);
    assert.equal((await request('/health/ready', { headers })).status, 404);
    assert.equal((await request('/admin/health/ready', { headers })).status, 401);
    assert.equal((await request('/admin/health/ready', { headers: { ...headers, Cookie: cookie('c') } })).status, 403);
    assert.equal(checks(), 0);
    assert.equal((await request('/auth/providers', { headers })).status, 429);
    const other = { ...headers, 'X-Forwarded-For': '192.0.2.8', Cookie: cookie('d') };
    const ready = await request('/admin/health/ready', { headers: other });
    assert.equal(ready.status, 200);
    assert.deepEqual(await ready.json(), { status: 'ok', database: 'ready' });
    assert.equal(checks(), 5);
    assert.equal((await request('/health/ready')).status, 200);
  });
});

test('Summon budgets follow the authenticated account across cookies and IPs', async () => {
  for (const mode of ['observe', 'enforce']) {
    await withApi({ API_ACCOUNT_LIMIT_MODE: mode, API_TRUSTED_PROXIES: '127.0.0.1' }, async (request) => {
      const submit = (path: string, token: string, ip: string) => request('/players/me/economy/' + path, {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: cookie(token), 'X-Forwarded-For': ip },
        // Invalid body stops at validation without touching the database stub.
        body: '{}',
      });
      assert.equal((await submit('summon', 'a', '192.0.2.1')).status, 400);
      assert.equal((await submit('summon', 'a', '192.0.2.1')).status, 400);
      assert.equal((await submit('summon', 'b', '192.0.2.2')).status, mode === 'enforce' ? 429 : 400);
      assert.equal((await submit('summon', 'c', '192.0.2.1')).status, 400);
      assert.equal((await submit('forge/enhance', 'a', '192.0.2.1')).status, 400);
    });
  }
});
