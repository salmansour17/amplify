import type { INestApplication } from '@nestjs/common';
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AuditController } from './audit/audit.controller.js';
import { DomainErrorFilter } from './http/domain-error.filter.js';
import { HealthController } from './health/health.controller.js';
import { JobsModule } from './jobs/jobs.module.js';
import { MailModule } from './mail/index.js';
import { MeController } from './me/me.controller.js';
import { InvitationsController } from './orgs/invitations.controller.js';
import { OrgsController } from './orgs/orgs.controller.js';
import { TenancyModule } from './tenancy/index.js';

@Module({
  imports: [TenancyModule, MailModule, JobsModule],
  controllers: [
    HealthController,
    MeController,
    OrgsController,
    InvitationsController,
    AuditController,
  ],
  providers: [{ provide: APP_FILTER, useClass: DomainErrorFilter }],
})
export class AppModule {}

/** App-wide settings, shared by main.ts and the tests so they serve the same routes. */
export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix('api');
  return app;
}
