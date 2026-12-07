import { Body, Controller, Get, Inject, Param, Put } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { brands } from '@amplify/core';
import { parseBody } from '../http/parse.js';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';

/**
 * A brand's kit (P1-04): voice guide, guardrails, visual identity and competitors. Everyone
 * reads it and the context the agents see; editors save it.
 */
@Controller('orgs/:orgId/brands/:brandId')
export class BrandKitController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  @RequireRole('reviewer')
  @Get('kit')
  get(@Tenant() tenant: TenantContext, @Param('brandId') brandId: string) {
    return withTenant(this.db, tenant, (tx) => brands.getBrandKit(tx, tenant.orgId, brandId));
  }

  @RequireRole('editor')
  @Put('kit')
  save(@Tenant() tenant: TenantContext, @Param('brandId') brandId: string, @Body() body: unknown) {
    return withTenant(this.db, tenant, async (tx) => {
      // The brand first, so another organisation's brand answers 404 before any 400.
      await brands.getBrand(tx, tenant.orgId, brandId);
      const input = parseBody(brands.BrandKitInput, body);
      return brands.saveBrandKit(tx, tenant.orgId, tenant.userId ?? '', brandId, input);
    });
  }

  /** Exactly the text every agent reads about the brand, so the team can check it. */
  @RequireRole('reviewer')
  @Get('context')
  context(@Tenant() tenant: TenantContext, @Param('brandId') brandId: string) {
    return withTenant(this.db, tenant, (tx) => brands.brandContextText(tx, tenant.orgId, brandId));
  }
}
