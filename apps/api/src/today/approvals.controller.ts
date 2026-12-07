import { Controller, Get, Inject } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { brands, content, cycles, strategy } from '@amplify/core';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';

const DAY = 24 * 60 * 60 * 1000;

/**
 * The approvals inbox (P3-02, demo scope): every decision waiting across the organisation's brands,
 * with how many items each holds and how many the guardrails flagged; the approved posts still to
 * post; and the posts of the last two weeks. Every figure is a count of rows.
 */
@Controller('orgs/:orgId/approvals')
export class ApprovalsController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  @RequireRole('reviewer')
  @Get()
  get(@Tenant() tenant: TenantContext) {
    return withTenant(this.db, tenant, async (tx) => {
      const now = Date.now();
      const active = await brands.listBrands(tx, tenant.orgId);
      const name = new Map(active.map((brand) => [brand.id, brand.name]));
      const month = strategy.nextMonth(new Date(now));

      const plans = [];
      for (const brand of active) {
        const plan = await strategy.getPlan(tx, tenant.orgId, brand.id, month);
        if (plan?.status === 'draft') {
          plans.push({
            kind: 'plan_to_approve' as const,
            brandId: brand.id,
            brandName: brand.name,
            month,
            items: 1,
            flagged: plan.findings.length,
          });
        }
      }

      const gates = [];
      for (const gate of await cycles.cyclesAtGates(tx, tenant.orgId)) {
        if (!name.has(gate.brandId)) continue;
        const cycle = await cycles.getCycle(tx, tenant.orgId, gate.brandId, gate.id);
        const ideasGate = cycle.state === 'awaiting_idea_approval';
        gates.push({
          kind: ideasGate ? ('ideas_to_approve' as const) : ('drafts_to_approve' as const),
          brandId: cycle.brandId,
          brandName: name.get(cycle.brandId) ?? '',
          cycleId: cycle.id,
          weekStart: cycle.weekStart,
          items: ideasGate ? cycle.ideas.length : cycle.content.length,
          flagged: ideasGate ? 0 : cycle.content.filter((post) => post.findings.length > 0).length,
        });
      }

      const posts = (
        await content.listScheduled(tx, tenant.orgId, {
          from: new Date(now - 14 * DAY),
          to: new Date(now + 28 * DAY),
        })
      )
        .filter((post) => name.has(post.brandId))
        .map((post) => ({ ...post, brandName: name.get(post.brandId) ?? '' }));

      return {
        waiting: [...plans, ...gates],
        toPost: posts.filter((post) => post.status === 'approved'),
        posted: posts.filter((post) => post.status === 'posted').reverse(),
      };
    });
  }
}
