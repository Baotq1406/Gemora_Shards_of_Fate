import type { NestExpressApplication } from "@nestjs/platform-express";
import { ApiErrorFilter } from "./api/api-error.filter.js";
import { configureApiDocs } from './api/api-docs.js';
import { configureRequestTraffic } from './api/request-traffic.js';

export function configureApp(app: NestExpressApplication): void {
  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new ApiErrorFilter());
  configureRequestTraffic(app);
  app.useBodyParser('json', { limit: '16kb' });
  configureApiDocs(app);
}
