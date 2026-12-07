import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { brands } from '@amplify/core';
import { parseBody } from '../http/parse.js';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';

/**
 * A brand's facts ledger (P1-02). Everyone reads; editors add, correct, confirm and retire,
 * and each of those verifies the fact as that person.
 */
@Controller('orgs/:orgId/brands/:brandId')
export class FactsController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  @RequireRole('reviewer')
  @Get('facts')
  list(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Query('retired') retired?: string,
  ) {
    return withTenant(this.db, tenant, (tx) =>
      brands.listFacts(tx, tenant.orgId, brandId, { includeRetired: retired === 'true' }),
    );
  }

  /** The facts that need a person: expired, or never confirmed. */
  @RequireRole('reviewer')
  @Get('questions')
  questions(@Tenant() tenant: TenantContext, @Param('brandId') brandId: string) {
    return withTenant(this.db, tenant, (tx) => brands.factQuestions(tx, tenant.orgId, brandId));
  }

  @RequireRole('editor')
  @Post('facts')
  add(@Tenant() tenant: TenantContext, @Param('brandId') brandId: string, @Body() body: unknown) {
    return withTenant(this.db, tenant, async (tx) => {
      // The brand first, so another organisation's brand answers 404 before any 400.
      await brands.getBrand(tx, tenant.orgId, brandId);
      const input = parseBody(brands.AddFactInput, body);
      return brands.addFact(tx, tenant.orgId, tenant.userId ?? '', brandId, input);
    });
  }

  @RequireRole('editor')
  @Patch('facts/:factId')
  update(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('factId') factId: string,
    @Body() body: unknown,
  ) {
    return withTenant(this.db, tenant, async (tx) => {
      await brands.getFact(tx, tenant.orgId, brandId, factId);
      const input = parseBody(brands.UpdateFactInput, body);
      return brands.updateFact(tx, tenant.orgId, tenant.userId ?? '', brandId, factId, input);
    });
  }

  @RequireRole('editor')
  @Post('facts/:factId/confirm')
  @HttpCode(200)
  confirm(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('factId') factId: string,
  ) {
    return withTenant(this.db, tenant, (tx) =>
      brands.confirmFact(tx, tenant.orgId, tenant.userId ?? '', brandId, factId),
    );
  }

  @RequireRole('editor')
  @Post('facts/:factId/retire')
  @HttpCode(200)
  retire(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('factId') factId: string,
  ) {
    return withTenant(this.db, tenant, (tx) =>
      brands.retireFact(tx, tenant.orgId, tenant.userId ?? '', brandId, factId),
    );
  }
}
