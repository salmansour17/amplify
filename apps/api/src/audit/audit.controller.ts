import { Controller, Get, Inject, Query } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { audit } from '@amplify/core';
import { DomainError } from '@amplify/shared';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';

/**
 * The organisation's audit log (P0-17), newest first. For admins and owners: it names who did
 * what to whom. `before` (an ISO time from the last page) and `limit` (1 to 200) page through it.
 */
@Controller('orgs/:orgId/audit-events')
export class AuditController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  @RequireRole('admin')
  @Get()
  list(
    @Tenant() tenant: TenantContext,
    @Query('before') before?: string,
    @Query('limit') limit?: string,
  ) {
    const page = {
      ...(before === undefined ? {} : { before: parseTime(before) }),
      ...(limit === undefined ? {} : { limit: parseLimit(limit) }),
    };
    return withTenant(this.db, tenant, (tx) => audit.listAuditEvents(tx, tenant.orgId, page));
  }
}

function parseTime(value: string): Date {
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) {
    throw new DomainError('invalid', 'invalid_input', '`before` must be an ISO date and time');
  }
  return time;
}

function parseLimit(value: string): number {
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
    throw new DomainError('invalid', 'invalid_input', '`limit` must be a whole number, 1 to 200');
  }
  return limit;
}
