import type { INestApplication } from '@nestjs/common';
import { Controller, Get, Inject, NotFoundException, Param } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  DB,
  Public,
  RequireRole,
  Tenant,
  TenancyModule,
  UserScoped,
} from '../../src/tenancy/index.js';
import { checkIsolation, listRoutes } from './harness.js';
import { demoFixture, startApp } from './setup.js';

// Proves the harness itself: it must pass a correct endpoint and catch each kind of mistake.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

/** Correct: reads through withTenant, so row-level security hides other organisations' brands. */
@Controller('orgs/:orgId/safe-brands')
class SafeBrandsController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  @RequireRole('reviewer')
  @Get(':brandId')
  async get(@Tenant() tenant: TenantContext, @Param('brandId') brandId: string) {
    const brand = await withTenant(this.db, tenant, (tx) =>
      tx.brand.findUnique({ where: { id: brandId } }),
    );
    if (!brand) throw new NotFoundException();
    return { id: brand.id };
  }
}

/** Leaky: checks membership of :orgId but reads the brand without the tenant. */
@Controller('orgs/:orgId/leaky-brands')
class LeakyBrandsController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  @RequireRole('reviewer')
  @Get(':brandId')
  async get(@Param('brandId') brandId: string) {
    const brand = await this.db.brand.findUnique({ where: { id: brandId } });
    if (!brand) throw new NotFoundException();
    return { id: brand.id, name: brand.name };
  }
}

/** Forgot its scope: no :orgId and no decorator. */
@Controller('everything')
class UnscopedController {
  @Get()
  list() {
    return [];
  }
}

/** Uses a path parameter the fixture does not know. */
@Controller('orgs/:orgId/widgets')
class UnknownParamController {
  @RequireRole('reviewer')
  @Get(':widgetId')
  get() {
    return {};
  }
}

/** Scoped to an organisation but forgot its role. */
@Controller('orgs/:orgId/settings')
class NoRoleController {
  @Get()
  get() {
    return {};
  }
}

/** Declared scopes the harness accepts. */
@Controller('me')
class MeController {
  @UserScoped()
  @Get('orgs')
  orgs() {
    return [];
  }

  @Public()
  @Get('ping')
  ping() {
    return 'pong';
  }
}

describe.skipIf(!url)('isolation harness', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startApp({
      imports: [TenancyModule],
      controllers: [
        SafeBrandsController,
        LeakyBrandsController,
        UnscopedController,
        UnknownParamController,
        NoRoleController,
        MeController,
      ],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('finds every route with its scope and role', () => {
    expect(
      listRoutes(app).map(
        (route) => `${route.method} ${route.path} ${route.scope} ${route.role ?? '-'}`,
      ),
    ).toEqual([
      'GET /api/everything org -',
      'GET /api/me/orgs user -',
      'GET /api/me/ping public -',
      'GET /api/orgs/:orgId/leaky-brands/:brandId org reviewer',
      'GET /api/orgs/:orgId/safe-brands/:brandId org reviewer',
      'GET /api/orgs/:orgId/settings org -',
      'GET /api/orgs/:orgId/widgets/:widgetId org reviewer',
    ]);
  });

  it('passes the correct endpoint and reports each mistake', async () => {
    const problems = await checkIsolation(app, demoFixture(app));
    expect(problems).toHaveLength(4);
    expect(problems[0]).toMatch(/^GET \/api\/everything .*without :orgId/);
    expect(problems[1]).toMatch(
      /^GET \/api\/orgs\/:orgId\/leaky-brands\/:brandId .*own :orgId and the victim's ids.* got 200/,
    );
    expect(problems[2]).toMatch(/^GET \/api\/orgs\/:orgId\/settings .*declares no role/);
    expect(problems[3]).toMatch(
      /^GET \/api\/orgs\/:orgId\/widgets\/:widgetId .*no fixture for :widgetId/,
    );
    expect(problems.join('\n')).not.toContain('safe-brands');
  }, 60_000); // Calls every route as several users; slow on a busy machine.
});
