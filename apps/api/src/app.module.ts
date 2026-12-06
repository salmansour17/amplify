import type { INestApplication } from '@nestjs/common';
import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller.js';
import { MeController } from './me/me.controller.js';
import { TenancyModule } from './tenancy/index.js';

@Module({
  imports: [TenancyModule],
  controllers: [HealthController, MeController],
})
export class AppModule {}

/** App-wide settings, shared by main.ts and the tests so they serve the same routes. */
export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix('api');
  return app;
}
