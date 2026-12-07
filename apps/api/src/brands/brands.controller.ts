import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { brands } from '@amplify/core';
import { parseBody } from '../http/parse.js';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';

/**
 * The organisation's brands (P1-01). Everyone sees them; editors add and change them, since that
 * is the marketing work; admins archive and restore, since that stops or restarts the work.
 */
@Controller('orgs/:orgId/brands')
export class BrandsController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  @RequireRole('reviewer')
  @Get()
  list(@Tenant() tenant: TenantContext, @Query('archived') archived?: string) {
    return withTenant(this.db, tenant, (tx) =>
      brands.listBrands(tx, tenant.orgId, { includeArchived: archived === 'true' }),
    );
  }

  @RequireRole('editor')
  @Post()
  create(@Tenant() tenant: TenantContext, @Body() body: unknown) {
    const input = parseBody(brands.CreateBrandInput, body);
    return withTenant(this.db, tenant, (tx) =>
      brands.createBrand(tx, tenant.orgId, tenant.userId ?? '', input),
    );
  }

  @RequireRole('reviewer')
  @Get(':brandId')
  get(@Tenant() tenant: TenantContext, @Param('brandId') brandId: string) {
    return withTenant(this.db, tenant, (tx) => brands.getBrand(tx, tenant.orgId, brandId));
  }

  @RequireRole('editor')
  @Patch(':brandId')
  update(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Body() body: unknown,
  ) {
    return withTenant(this.db, tenant, async (tx) => {
      // Find the brand first, so another organisation's brand answers 404 before any 400.
      await brands.getBrand(tx, tenant.orgId, brandId);
      const input = parseBody(brands.UpdateBrandInput, body);
      return brands.updateBrand(tx, tenant.orgId, tenant.userId ?? '', brandId, input);
    });
  }

  @RequireRole('admin')
  @Post(':brandId/archive')
  @HttpCode(200)
  archive(@Tenant() tenant: TenantContext, @Param('brandId') brandId: string) {
    return withTenant(this.db, tenant, (tx) =>
      brands.archiveBrand(tx, tenant.orgId, tenant.userId ?? '', brandId),
    );
  }

  @RequireRole('admin')
  @Post(':brandId/restore')
  @HttpCode(200)
  restore(@Tenant() tenant: TenantContext, @Param('brandId') brandId: string) {
    return withTenant(this.db, tenant, (tx) =>
      brands.restoreBrand(tx, tenant.orgId, tenant.userId ?? '', brandId),
    );
  }
}
