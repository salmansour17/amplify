import { Controller, Get, Inject } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { brands, content, cycles, strategy } from '@amplify/core';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';

/**
 * Today (P4-01, demo scope): what waits on a person across the organisation's brands, and the
 * posts of the next seven days. Every figure is a count of rows; nothing is written by a model.
 */
@Controller('orgs/:orgId/today')
export class TodayController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  @RequireRole('reviewer')
  @Get()
  get(@Tenant() tenant: TenantContext) {
    return withTenant(this.db, tenant, async (tx) => {
      const now = new Date();
      const inAWeek = new Date(now);
      inAWeek.setUTCDate(inAWeek.getUTCDate() + 7);
      const active = await brands.listBrands(tx, tenant.orgId);
      const month = strategy.nextMonth(now);
      const plans = await Promise.all(
        active.map(async (brand) => ({
          brand,
          plan: await strategy.getPlan(tx, tenant.orgId, brand.id, month),
        })),
      );
      const gates = await cycles.cyclesAtGates(tx, tenant.orgId);
      const posts = await content.listScheduled(tx, tenant.orgId, { from: now, to: inAWeek });
      const name = new Map(active.map((brand) => [brand.id, brand.name]));
      return {
        month,
        decisions: [
          ...plans
            .filter(({ plan }) => !plan || plan.status === 'draft')
            .map(({ brand, plan }) => ({
              kind: plan ? ('plan_to_approve' as const) : ('plan_to_write' as const),
              brandId: brand.id,
              brandName: brand.name,
              month,
            })),
          ...gates
            .filter((cycle) => name.has(cycle.brandId))
            .map((cycle) => ({
              kind:
                cycle.state === 'awaiting_idea_approval'
                  ? ('ideas_to_approve' as const)
                  : ('drafts_to_approve' as const),
              brandId: cycle.brandId,
              brandName: name.get(cycle.brandId) ?? '',
              cycleId: cycle.id,
              weekStart: cycle.weekStart,
            })),
        ],
        posts: posts
          .filter((post) => name.has(post.brandId))
          .map((post) => ({ ...post, brandName: name.get(post.brandId) ?? '' })),
      };
    });
  }
}
