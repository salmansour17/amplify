import type { INestApplication } from '@nestjs/common';
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { DomainErrorFilter } from './http/domain-error.filter.js';
import { HealthController } from './health/health.controller.js';
import { MeController } from './me/me.controller.js';
import { OrgsController } from './orgs/orgs.controller.js';
import { TenancyModule } from './tenancy/index.js';

@Module({
  imports: [TenancyModule],
  controllers: [HealthController, MeController, OrgsController],
  providers: [{ provide: APP_FILTER, useClass: DomainErrorFilter }],
})
export class AppModule {}

/** App-wide settings, shared by main.ts and the tests so they serve the same routes. */
export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix('api');
  return app;
}
