import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { brands, content, cycles } from '@amplify/core';
import { parseBody } from '../http/parse.js';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';
import type { CycleAgents } from './cycle-agents.js';
import { CYCLE_AGENTS } from './cycle-agents.js';

/**
 * Weekly cycles (Phase 2, demo scope). Everyone reads them; editors start a cycle, ask for new
 * ideas and edit drafts; the owner and admins pass the two gates. The agents run between
 * transactions, so no database transaction waits on a model.
 */
@Controller('orgs/:orgId/brands/:brandId/cycles')
export class CyclesController {
  constructor(
    @Inject(DB) private readonly db: PrismaClient,
    @Inject(CYCLE_AGENTS) private readonly agents: CycleAgents,
  ) {}

  @RequireRole('reviewer')
  @Get()
  list(@Tenant() tenant: TenantContext, @Param('brandId') brandId: string) {
    return withTenant(this.db, tenant, (tx) => cycles.listCycles(tx, tenant.orgId, brandId));
  }

  /** Starts next week's cycle from the approved plan: ideas, then the critic. */
  @RequireRole('editor')
  @Post()
  @HttpCode(200)
  async start(@Tenant() tenant: TenantContext, @Param('brandId') brandId: string) {
    const ready = await withTenant(this.db, tenant, async (tx) => ({
      ...(await cycles.cycleStart(tx, tenant.orgId, brandId)),
      context: await brands.brandContext(tx, tenant.orgId, brandId),
    }));
    if (ready.existing) {
      return withTenant(this.db, tenant, (tx) =>
        cycles.getCycle(tx, tenant.orgId, brandId, ready.existing?.id ?? ''),
      );
    }
    const ideas = await this.agents.ideas(ready.context, ready.plan.plan);
    const reviews = await this.agents.critique(ready.context, ideas);
    return withTenant(this.db, tenant, (tx) =>
      cycles.startCycle(tx, tenant.orgId, tenant.userId ?? '', {
        brandId,
        planId: ready.plan.id,
        weekStart: ready.weekStart,
        source: this.agents.source,
        ideas,
        reviews,
      }),
    );
  }

  @RequireRole('reviewer')
  @Get(':cycleId')
  get(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('cycleId') cycleId: string,
  ) {
    return withTenant(this.db, tenant, (tx) => cycles.getCycle(tx, tenant.orgId, brandId, cycleId));
  }

  /** Gate 1, request changes: new ideas, reviewed again. */
  @RequireRole('editor')
  @Post(':cycleId/ideas/rewrite')
  @HttpCode(200)
  async rewrite(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('cycleId') cycleId: string,
  ) {
    const ready = await withTenant(this.db, tenant, async (tx) => {
      await cycles.cycleAtIdeas(tx, tenant.orgId, brandId, cycleId);
      return {
        start: await cycles.cycleStart(tx, tenant.orgId, brandId),
        context: await brands.brandContext(tx, tenant.orgId, brandId),
      };
    });
    const ideas = await this.agents.ideas(ready.context, ready.start.plan.plan);
    const reviews = await this.agents.critique(ready.context, ideas);
    return withTenant(this.db, tenant, (tx) =>
      cycles.replaceIdeas(tx, tenant.orgId, tenant.userId ?? '', brandId, cycleId, ideas, reviews),
    );
  }

  /** Gate 1, approve: the chosen ideas go to production, and the drafts come back for gate 2. */
  @RequireRole('admin')
  @Post(':cycleId/ideas/approve')
  @HttpCode(200)
  async approveIdeas(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('cycleId') cycleId: string,
    @Body() body: unknown,
  ) {
    const ready = await withTenant(this.db, tenant, async (tx) => {
      await cycles.getCycle(tx, tenant.orgId, brandId, cycleId);
      const { ideaIds } = parseBody(cycles.ApproveIdeasInput, body);
      return {
        chosen: await cycles.selectIdeas(tx, tenant.orgId, brandId, cycleId, ideaIds),
        context: await brands.brandContext(tx, tenant.orgId, brandId),
      };
    });
    const drafts = await this.agents.drafts(
      ready.context,
      ready.chosen.map((idea) => idea.idea),
    );
    return withTenant(this.db, tenant, (tx) =>
      cycles.saveCycleDrafts(
        tx,
        tenant.orgId,
        tenant.userId ?? '',
        brandId,
        cycleId,
        ready.chosen.flatMap((idea, index) => {
          const draft = drafts[index];
          return draft ? [{ ideaId: idea.id, draft }] : [];
        }),
      ),
    );
  }

  @RequireRole('editor')
  @Patch(':cycleId/content/:contentId')
  edit(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('cycleId') cycleId: string,
    @Param('contentId') contentId: string,
    @Body() body: unknown,
  ) {
    return withTenant(this.db, tenant, async (tx) => {
      await cycles.getCycle(tx, tenant.orgId, brandId, cycleId);
      const input = parseBody(content.EditDraftInput, body);
      return content.editDraft(tx, tenant.orgId, tenant.userId ?? '', cycleId, contentId, input);
    });
  }

  /** Gate 2, approve: every draft is approved and scheduled across the week. */
  @RequireRole('admin')
  @Post(':cycleId/drafts/approve')
  @HttpCode(200)
  approveDrafts(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('cycleId') cycleId: string,
  ) {
    return withTenant(this.db, tenant, (tx) =>
      cycles.approveDrafts(tx, tenant.orgId, tenant.userId ?? '', brandId, cycleId),
    );
  }
}
