import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { brands } from '@amplify/core';
import { parseBody } from '../http/parse.js';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';

/** A brand's audiences (P1-03). Everyone reads; editors add, change, archive and restore. */
@Controller('orgs/:orgId/brands/:brandId/audiences')
export class AudiencesController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  @RequireRole('reviewer')
  @Get()
  list(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Query('archived') archived?: string,
  ) {
    return withTenant(this.db, tenant, (tx) =>
      brands.listAudiences(tx, tenant.orgId, brandId, { includeArchived: archived === 'true' }),
    );
  }

  @RequireRole('reviewer')
  @Get(':audienceId')
  get(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('audienceId') audienceId: string,
  ) {
    return withTenant(this.db, tenant, (tx) =>
      brands.getAudience(tx, tenant.orgId, brandId, audienceId),
    );
  }

  @RequireRole('editor')
  @Post()
  create(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Body() body: unknown,
  ) {
    return withTenant(this.db, tenant, async (tx) => {
      // The brand first, so another organisation's brand answers 404 before any 400.
      await brands.getBrand(tx, tenant.orgId, brandId);
      const input = parseBody(brands.CreateAudienceInput, body);
      return brands.createAudience(tx, tenant.orgId, tenant.userId ?? '', brandId, input);
    });
  }

  @RequireRole('editor')
  @Patch(':audienceId')
  update(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('audienceId') audienceId: string,
    @Body() body: unknown,
  ) {
    return withTenant(this.db, tenant, async (tx) => {
      await brands.getAudience(tx, tenant.orgId, brandId, audienceId);
      const input = parseBody(brands.UpdateAudienceInput, body);
      return brands.updateAudience(
        tx,
        tenant.orgId,
        tenant.userId ?? '',
        brandId,
        audienceId,
        input,
      );
    });
  }

  @RequireRole('editor')
  @Post(':audienceId/archive')
  @HttpCode(200)
  archive(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('audienceId') audienceId: string,
  ) {
    return withTenant(this.db, tenant, (tx) =>
      brands.archiveAudience(tx, tenant.orgId, tenant.userId ?? '', brandId, audienceId),
    );
  }

  @RequireRole('editor')
  @Post(':audienceId/restore')
  @HttpCode(200)
  restore(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('audienceId') audienceId: string,
  ) {
    return withTenant(this.db, tenant, (tx) =>
      brands.restoreAudience(tx, tenant.orgId, tenant.userId ?? '', brandId, audienceId),
    );
  }
}
