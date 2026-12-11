import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import { isIP } from 'node:net';
import { performance } from 'node:perf_hooks';
import { TrafficControl } from './traffic-control.js';

export const requestIp = (request: Request) => request.ip || request.socket.remoteAddress || 'unknown';

export function isDirectLoopback(request: Request): boolean {
  const peer = request.socket.remoteAddress;
  return (peer === '127.0.0.1' || peer === '::1' || peer === '::ffff:127.0.0.1') &&
    request.headers['x-forwarded-for'] === undefined;
}

export function configureRequestTraffic(app: NestExpressApplication): void {
  const addresses = (process.env.API_TRUSTED_PROXIES ?? '').split(',').map(value => value.trim()).filter(Boolean);
  if (addresses.some(address => !isIP(address) || address.includes('%'))) {
    throw new Error('API_TRUSTED_PROXIES must list exact proxy IP addresses.');
  }
  const traffic = app.get(TrafficControl);
  const logTraffic = process.env.API_TRAFFIC_LOGS === 'true';
  app.set('trust proxy', addresses.length ? addresses : false);
  const trustProxy = app.getHttpAdapter().getInstance().get('trust proxy fn') as (address: string, hop: number) => boolean;

  // Runs before JSON parsing and session lookup. Use only paths defined by Express in logs.
  app.use('/api/v1', (req: Request, res: Response, next: NextFunction) => {
    const forwardedId = req.get('x-request-id');
    const id = req.socket.remoteAddress && trustProxy(req.socket.remoteAddress, 0) &&
      forwardedId && /^[a-f0-9]{32}$/.test(forwardedId) ? forwardedId : randomBytes(16).toString('hex');
    res.setHeader('X-Request-ID', id);
    res.setHeader('Cache-Control', 'no-store');
    if (logTraffic) {
      const start = performance.now();
      res.once('finish', () => {
        console.log(JSON.stringify({
          event: 'api_request',
          id,
          method: req.method,
          route: typeof req.route?.path === 'string' ? req.route.path : null,
          status: res.statusCode,
          durationMs: Math.round(performance.now() - start),
          rateLimit: res.locals.rateLimit,
          accountLimit: res.locals.accountLimit,
        }));
      });
    }

    if (['GET', 'HEAD'].includes(req.method) &&
        (req.path === '/health' || (req.path === '/health/ready' && isDirectLoopback(req)))) {
      next();
      return;
    }
    try {
      traffic.limit('ip', requestIp(req), traffic.ipPerMinute, 60_000);
    } catch (error) {
      next(error);
      return;
    }
    next();
  });
}
