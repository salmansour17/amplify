import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { brands, strategy } from '@amplify/core';
import { DomainError } from '@amplify/shared';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';
import type { Strategist } from './strategist.js';
import { STRATEGIST } from './strategist.js';

/**
 * A brand's monthly plans (P1-09, P1-10). Everyone reads them; editors have the strategist write
 * a draft and edit it; the owner and admins approve it or reopen it.
 */
@Controller('orgs/:orgId/brands/:brandId/plans')
export class PlansController {
  constructor(
    @Inject(DB) private readonly db: PrismaClient,
    @Inject(STRATEGIST) private readonly strategist: Strategist,
  ) {}

  /** The month the strategy screen opens on: the next one. */
  @RequireRole('reviewer')
  @Get()
  async next(@Tenant() tenant: TenantContext, @Param('brandId') brandId: string) {
    const month = strategy.nextMonth();
    const plan = await withTenant(this.db, tenant, (tx) =>
      strategy.getPlan(tx, tenant.orgId, brandId, month),
    );
    return { month, plan };
  }

  @RequireRole('reviewer')
  @Get(':month')
  async get(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('month') month: string,
  ) {
    const plan = await withTenant(this.db, tenant, (tx) =>
      strategy.getPlan(tx, tenant.orgId, brandId, month),
    );
    return { month, plan };
  }

  /** The strategist writes the month's draft. The call to Claude runs outside any transaction. */
  @RequireRole('editor')
  @Post(':month/write')
  @HttpCode(200)
  async write(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('month') month: string,
  ) {
    const context = await withTenant(this.db, tenant, async (tx) => {
      await brands.getBrand(tx, tenant.orgId, brandId);
      strategy.monthStart(month);
      const existing = await strategy.getPlan(tx, tenant.orgId, brandId, month);
      // Checked again when saving; checked here so no call is paid for a plan that cannot change.
      if (existing?.status === 'approved') {
        throw new DomainError('conflict', 'plan_approved', 'Reopen the approved plan to change it');
      }
      return strategy.planContext(tx, tenant.orgId, brandId);
    });
    const written = await this.strategist.write(context, month);
    return withTenant(this.db, tenant, (tx) =>
      strategy.saveWrittenPlan(tx, tenant.orgId, tenant.userId ?? '', brandId, month, written),
    );
  }

  @RequireRole('editor')
  @Patch(':month')
  edit(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('month') month: string,
    @Body() body: unknown,
  ) {
    return withTenant(this.db, tenant, async (tx) => {
      await brands.getBrand(tx, tenant.orgId, brandId);
      return strategy.editPlan(tx, tenant.orgId, tenant.userId ?? '', brandId, month, body);
    });
  }

  @RequireRole('admin')
  @Post(':month/approve')
  @HttpCode(200)
  approve(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('month') month: string,
  ) {
    return withTenant(this.db, tenant, async (tx) => {
      await brands.getBrand(tx, tenant.orgId, brandId);
      return strategy.approvePlan(tx, tenant.orgId, tenant.userId ?? '', brandId, month);
    });
  }

  @RequireRole('admin')
  @Post(':month/reopen')
  @HttpCode(200)
  reopen(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('month') month: string,
  ) {
    return withTenant(this.db, tenant, async (tx) => {
      await brands.getBrand(tx, tenant.orgId, brandId);
      return strategy.reopenPlan(tx, tenant.orgId, tenant.userId ?? '', brandId, month);
    });
  }
}
