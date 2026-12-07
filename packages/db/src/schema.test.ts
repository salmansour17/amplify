import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Static checks on the schema and migrations. They need no database.

const PRISMA = join(import.meta.dirname, '../prisma');
const schema = readFileSync(join(PRISMA, 'schema.prisma'), 'utf8');

/** Models that are not owned by one organisation. Adding one here needs a reason. */
const NOT_TENANT_OWNED: Record<string, string> = {
  User: 'a person can belong to several organisations, through memberships',
  Organization: 'the tenant itself',
  AuditEvent: 'org_id is optional: some events, such as a failed sign-in, have no organisation',
};

const models = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map(([, name, body]) => ({
  name: name ?? '',
  body: body ?? '',
}));

describe('schema', () => {
  it('has the identity, invitation, brands, facts, audiences, brand kits, brain reviews, audit, autonomy, strategy plan, cycle and content tables', () => {
    expect(models.map((model) => model.name)).toEqual([
      'User',
      'Organization',
      'Membership',
      'Invitation',
      'Brand',
      'Fact',
      'Audience',
      'BrandKit',
      'BrainReview',
      'AuditEvent',
      'AutonomySetting',
      'AutonomyPause',
      'StrategyPlan',
      'Cycle',
      'CycleIdea',
      'ContentItem',
    ]);
  });

  it('gives every tenant-owned table a required org_id with an index', () => {
    for (const model of models.filter((m) => !(m.name in NOT_TENANT_OWNED))) {
      expect(model.body, model.name).toMatch(/^\s+orgId\s+String\s+@map\("org_id"\) @db\.Uuid$/m);
      expect(model.body, model.name).toMatch(/@@(index|unique)\(\[orgId\b/);
    }
  });

  it('maps every table and column to snake_case', () => {
    for (const model of models) {
      expect(model.body, model.name).toMatch(/@@map\("[a-z_]+"\)/);
      const camelFields = [...model.body.matchAll(/^\s+([a-z]+[A-Z]\w*)\s+(\w+)(\??)\s+(.*)$/gm)]
        .filter(([, , type]) => /^(String|DateTime|Json|Boolean|Int)$/.test(type ?? ''))
        .filter(([, , , , rest]) => !rest?.includes('@map('));
      expect(
        camelFields.map(([, field]) => field),
        model.name,
      ).toEqual([]);
    }
  });
});

describe('migrations', () => {
  const folders = readdirSync(join(PRISMA, 'migrations'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  it('starts with the init migration', () => {
    expect(folders[0]).toMatch(/^\d{14}_init$/);
  });

  it('makes the audit log append-only in the database', () => {
    const init = readFileSync(
      join(PRISMA, 'migrations', folders[0] ?? '', 'migration.sql'),
      'utf8',
    );
    expect(init).toContain('BEFORE UPDATE OR DELETE ON "audit_events"');
    expect(init).toContain('BEFORE TRUNCATE ON "audit_events"');
  });
});
