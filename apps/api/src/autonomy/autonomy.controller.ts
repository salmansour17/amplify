import { Body, Controller, Get, HttpCode, Inject, Patch, Post } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { autonomy } from '@amplify/core';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';

/**
 * The organisation's autonomy (P0-22): the level of each kind of outgoing action, and the pause
 * switch. Stopping is easy and raising is guarded: any editor may pause, an admin resumes, and
 * only an owner changes a level.
 */
@Controller('orgs/:orgId')
export class AutonomyController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  @RequireRole('reviewer')
  @Get('autonomy')
  get(@Tenant() tenant: TenantContext) {
    return withTenant(this.db, tenant, (tx) => autonomy.getAutonomy(tx, tenant.orgId));
  }

  @RequireRole('owner')
  @Patch('autonomy')
  setLevel(@Tenant() tenant: TenantContext, @Body() body: unknown) {
    return withTenant(this.db, tenant, (tx) =>
      autonomy.setLevel(tx, tenant.orgId, tenant.userId ?? '', body),
    );
  }

  @RequireRole('editor')
  @Post('pause')
  @HttpCode(200)
  pause(@Tenant() tenant: TenantContext) {
    return withTenant(this.db, tenant, (tx) =>
      autonomy.pause(tx, tenant.orgId, tenant.userId ?? ''),
    );
  }

  @RequireRole('admin')
  @Post('resume')
  @HttpCode(200)
  resume(@Tenant() tenant: TenantContext) {
    return withTenant(this.db, tenant, (tx) =>
      autonomy.resume(tx, tenant.orgId, tenant.userId ?? ''),
    );
  }
}
