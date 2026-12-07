import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { brands, content } from '@amplify/core';
import { DomainError } from '@amplify/shared';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const WEEKS = 4;

/** The Sunday on or before a date. */
function sundayOf(date: Date): Date {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());
  return start;
}

/** The brand's calendar (P3-01, demo scope): approved posts over four weeks from a Sunday. */
@Controller('orgs/:orgId/brands/:brandId/calendar')
export class CalendarController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  @RequireRole('reviewer')
  @Get()
  async get(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Query('from') fromText?: string,
  ) {
    if (fromText !== undefined && (!DAY.test(fromText) || Number.isNaN(Date.parse(fromText)))) {
      throw new DomainError('invalid', 'invalid_date', 'from is YYYY-MM-DD');
    }
    const from = sundayOf(fromText ? new Date(`${fromText}T00:00:00Z`) : new Date());
    const to = new Date(from);
    to.setUTCDate(to.getUTCDate() + WEEKS * 7);
    const posts = await withTenant(this.db, tenant, async (tx) => {
      await brands.getBrand(tx, tenant.orgId, brandId);
      return content.listScheduled(tx, tenant.orgId, { from, to, brandId });
    });
    return { from: from.toISOString().slice(0, 10), weeks: WEEKS, posts };
  }
}
