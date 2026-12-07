import type { INestApplication } from '@nestjs/common';
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { corsOrigins } from './config.js';
import { requestContext } from './http/request-context.js';
import { AuditController } from './audit/audit.controller.js';
import { AutonomyController } from './autonomy/autonomy.controller.js';
import { BrandsController } from './brands/brands.controller.js';
import { AudiencesController } from './brands/audiences.controller.js';
import { FactsController } from './brands/facts.controller.js';
import { BrandKitController } from './brands/kit.controller.js';
import { BrainReviewController } from './brands/review.controller.js';
import { ErrorFilter } from './http/error.filter.js';
import { HealthController } from './health/health.controller.js';
import { JobsModule } from './jobs/jobs.module.js';
import { MailModule } from './mail/index.js';
import { MeController } from './me/me.controller.js';
import { InvitationsController } from './orgs/invitations.controller.js';
import { OrgsController } from './orgs/orgs.controller.js';
import { CalendarController } from './cycles/calendar.controller.js';
import { ChatController } from './chat/chat.controller.js';
import { COFOUNDER, cofounderFor } from './chat/cofounder.js';
import { ContentController } from './cycles/content.controller.js';
import { CYCLE_AGENTS, cycleAgentsFor } from './cycles/cycle-agents.js';
import { CyclesController } from './cycles/cycles.controller.js';
import { PlansController } from './strategy/plans.controller.js';
import { OnboardingController } from './onboarding/onboarding.controller.js';
import { SITE_READER, siteReaderFor } from './onboarding/reader.js';
import { ApprovalsController } from './today/approvals.controller.js';
import { TodayController } from './today/today.controller.js';
import { STRATEGIST, strategistFor } from './strategy/strategist.js';
import { TenancyModule } from './tenancy/index.js';

@Module({
  imports: [TenancyModule, MailModule, JobsModule],
  controllers: [
    HealthController,
    MeController,
    OrgsController,
    InvitationsController,
    AuditController,
    AutonomyController,
    BrandsController,
    FactsController,
    AudiencesController,
    BrandKitController,
    BrainReviewController,
    PlansController,
    CyclesController,
    CalendarController,
    ContentController,
    ChatController,
    OnboardingController,
    TodayController,
    ApprovalsController,
  ],
  providers: [
    { provide: APP_FILTER, useClass: ErrorFilter },
    { provide: STRATEGIST, useFactory: () => strategistFor() },
    { provide: CYCLE_AGENTS, useFactory: () => cycleAgentsFor() },
    { provide: COFOUNDER, useFactory: () => cofounderFor() },
    { provide: SITE_READER, useFactory: () => siteReaderFor() },
  ],
})
export class AppModule {}

/** App-wide settings, shared by main.ts and the tests so they serve the same routes. */
export function configureApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix('api');
  // Every request gets an id that its log lines, its error answer and its Sentry event share.
  app.use(requestContext);
  // In staging and production the web app is on another domain (P0-19): only it may call the
  // API from a browser. Sign-in travels in the Authorization header, never in cookies.
  app.enableCors({
    origin: corsOrigins(),
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['authorization', 'content-type', 'x-request-id'],
    exposedHeaders: ['x-request-id'],
    maxAge: 600,
  });
  return app;
}
