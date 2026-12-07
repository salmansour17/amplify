// Demo data for local development and previews (P0-12): one agency with three brands and one
// business with its own brand. Run it with npm run db:seed, or npm run setup for everything.
//
// Balesh is the real startup from the hand-run prototype (prototype/balesh-cycle-1). Every other
// name is a placeholder that says it is an example: the seed must not invent businesses, people
// or facts. Balesh's website is not recorded in the prototype, so it stays empty.
//
// The ids are fixed so the seed can run again without duplicating anything, and so tests and
// links can point at the demo. The demo users cannot sign in until sign-in arrives (P0-14).
import { createHash } from 'node:crypto';
import type { PrismaClient } from './generated/prisma/client.js';
import {
  FactSource,
  Locale,
  OrganizationKind,
  Platform,
  Register,
  Role,
} from './generated/prisma/enums.js';

export const DEMO = {
  agency: {
    id: '019aee00-0000-7000-8000-000000000001',
    name: 'Demo agency',
    kind: OrganizationKind.agency,
    locale: Locale.ar,
    brands: [
      { id: '019aee00-0000-7000-8000-000000000101', name: 'Balesh', locale: Locale.ar },
      { id: '019aee00-0000-7000-8000-000000000102', name: 'Example café', locale: Locale.ar },
      { id: '019aee00-0000-7000-8000-000000000103', name: 'Example clinic', locale: Locale.en },
    ],
  },
  business: {
    id: '019aee00-0000-7000-8000-000000000002',
    name: 'Demo business',
    kind: OrganizationKind.business,
    locale: Locale.ar,
    brands: [
      { id: '019aee00-0000-7000-8000-000000000201', name: 'Example shop', locale: Locale.ar },
    ],
  },
  users: [
    {
      id: '019aee00-0000-7000-8000-000000001001',
      email: 'owner@agency.example',
      name: 'Agency owner (demo)',
      locale: Locale.ar,
      memberships: [
        { id: '019aee00-0000-7000-8000-000000002001', org: 'agency', role: Role.owner },
      ],
    },
    {
      id: '019aee00-0000-7000-8000-000000001002',
      email: 'editor@agency.example',
      name: 'Agency editor (demo)',
      locale: Locale.en,
      memberships: [
        { id: '019aee00-0000-7000-8000-000000002002', org: 'agency', role: Role.editor },
      ],
    },
    {
      id: '019aee00-0000-7000-8000-000000001003',
      email: 'reviewer@client.example',
      name: 'Client reviewer (demo)',
      locale: Locale.ar,
      memberships: [
        { id: '019aee00-0000-7000-8000-000000002003', org: 'agency', role: Role.reviewer },
      ],
    },
    {
      id: '019aee00-0000-7000-8000-000000001004',
      email: 'owner@business.example',
      name: 'Business owner (demo)',
      locale: Locale.ar,
      memberships: [
        { id: '019aee00-0000-7000-8000-000000002004', org: 'business', role: Role.owner },
      ],
    },
  ],
  // One open invitation per organisation (P0-16). The tokens are public demo values, so a
  // developer can open /invite/<token>; real tokens are random and only their hash is stored.
  invitations: [
    {
      id: '019aee00-0000-7000-8000-000000003001',
      org: 'agency',
      email: 'invitee@agency.example',
      role: Role.editor,
      token: 'demo-agency-invitation',
    },
    {
      id: '019aee00-0000-7000-8000-000000003002',
      org: 'business',
      email: 'invitee@business.example',
      role: Role.editor,
      token: 'demo-business-invitation',
    },
  ],
  // Example facts for the example café (P1-02): one checked recently, one past its check date,
  // which shows as a question. Example values for a made-up brand, not real data.
  facts: [
    {
      id: '019aee00-0000-7000-8000-000000004001',
      brand: '019aee00-0000-7000-8000-000000000102',
      claim: 'Opening hours',
      value: '8:00 to 22:00',
      unit: null,
      source: FactSource.team,
      checkedDaysAgo: 5,
    },
    {
      id: '019aee00-0000-7000-8000-000000004002',
      brand: '019aee00-0000-7000-8000-000000000102',
      claim: 'Price of a flat white',
      value: '2.5',
      unit: 'JOD',
      source: FactSource.website,
      checkedDaysAgo: 100,
    },
  ],
  // Example audiences for the example café (P1-03): two audiences in two dialects, so the
  // screens show that audiences never blend. Placeholders for a made-up brand.
  audiences: [
    {
      id: '019aee00-0000-7000-8000-000000005001',
      brand: '019aee00-0000-7000-8000-000000000102',
      name: 'University students nearby',
      language: Locale.ar,
      dialect: 'ar-JO',
      register: Register.casual,
      platforms: [Platform.instagram, Platform.tiktok],
    },
    {
      id: '019aee00-0000-7000-8000-000000005002',
      brand: '019aee00-0000-7000-8000-000000000102',
      name: 'Visitors from Egypt',
      language: Locale.ar,
      dialect: 'ar-EG',
      register: Register.neutral,
      platforms: [Platform.facebook, Platform.instagram],
    },
  ],
  // An example kit for the example café (P1-04), so the agents' view has something to show.
  // Placeholder text for a made-up brand.
  brandKit: {
    brand: '019aee00-0000-7000-8000-000000000102',
    voice: 'Example voice: warm, brief and local, like a neighbour behind the counter.',
    voiceDo: ['Short sentences', 'Mention the neighbourhood'],
    voiceDont: ['Capital letters for emphasis'],
    bannedPhrases: ['cheap', 'best in town'],
    rules: ['Never compare prices with other cafés'],
    hashtagLimit: 3,
  },
} as const;

/** How invitation tokens are stored: the SHA-256 hash, in hex. identity.hashToken does the same. */
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export interface SeedSummary {
  organizations: number;
  brands: number;
  users: number;
  memberships: number;
  invitations: number;
}

/**
 * Writes the demo data, creating or restoring each row by its fixed id. Runs on the connection's
 * own role (a system path, outside withTenant) and refuses to run in production.
 */
export async function seedDemo(db: PrismaClient): Promise<SeedSummary> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The demo seed does not run in production.');
  }
  const summary: SeedSummary = {
    organizations: 0,
    brands: 0,
    users: 0,
    memberships: 0,
    invitations: 0,
  };

  await db.$transaction(async (tx) => {
    for (const org of [DEMO.agency, DEMO.business]) {
      const fields = { name: org.name, kind: org.kind, locale: org.locale };
      await tx.organization.upsert({
        where: { id: org.id },
        create: { id: org.id, ...fields },
        update: fields,
      });
      summary.organizations += 1;
      for (const brand of org.brands) {
        const brandFields = {
          orgId: org.id,
          name: brand.name,
          locale: brand.locale,
          archivedAt: null,
        };
        await tx.brand.upsert({
          where: { id: brand.id },
          create: { id: brand.id, ...brandFields },
          update: brandFields,
        });
        summary.brands += 1;
      }
    }

    for (const user of DEMO.users) {
      const fields = { email: user.email, name: user.name, locale: user.locale };
      await tx.user.upsert({
        where: { id: user.id },
        create: { id: user.id, ...fields },
        update: fields,
      });
      summary.users += 1;
      for (const membership of user.memberships) {
        const orgId = DEMO[membership.org].id;
        // A membership changed or removed since the last run comes back as it was, by its id.
        await tx.membership.deleteMany({
          where: { orgId, userId: user.id, NOT: { id: membership.id } },
        });
        await tx.membership.upsert({
          where: { id: membership.id },
          create: { id: membership.id, orgId, userId: user.id, role: membership.role },
          update: { orgId, userId: user.id, role: membership.role },
        });
        summary.memberships += 1;
      }
    }

    // Invitations made since the last run go; the demo ones come back open for 30 days.
    await tx.invitation.deleteMany({
      where: {
        orgId: { in: [DEMO.agency.id, DEMO.business.id] },
        id: { notIn: DEMO.invitations.map((invitation) => invitation.id) },
      },
    });
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    for (const invitation of DEMO.invitations) {
      const fields = {
        orgId: DEMO[invitation.org].id,
        email: invitation.email,
        role: invitation.role,
        tokenHash: hashToken(invitation.token),
        invitedBy: null,
        expiresAt,
        acceptedAt: null,
        revokedAt: null,
      };
      await tx.invitation.upsert({
        where: { id: invitation.id },
        create: { id: invitation.id, ...fields },
        update: fields,
      });
      summary.invitations += 1;
    }

    // Facts added since the last run go; the demo ones come back, checked by the agency owner
    // and good for 90 days from that check.
    await tx.fact.deleteMany({
      where: {
        orgId: { in: [DEMO.agency.id, DEMO.business.id] },
        id: { notIn: DEMO.facts.map((fact) => fact.id) },
      },
    });
    const day = 24 * 60 * 60 * 1000;
    for (const fact of DEMO.facts) {
      const verifiedAt = new Date(Date.now() - fact.checkedDaysAgo * day);
      const fields = {
        orgId: DEMO.agency.id,
        brandId: fact.brand,
        claim: fact.claim,
        value: fact.value,
        unit: fact.unit,
        source: fact.source,
        sourceDetail: null,
        verifiedBy: DEMO.users[0].id,
        verifiedAt,
        expiresAt: new Date(verifiedAt.getTime() + 90 * day),
        retiredAt: null,
      };
      await tx.fact.upsert({
        where: { id: fact.id },
        create: { id: fact.id, ...fields },
        update: fields,
      });
    }

    // Audiences added since the last run go; the demo ones come back as they were.
    await tx.audience.deleteMany({
      where: {
        orgId: { in: [DEMO.agency.id, DEMO.business.id] },
        id: { notIn: DEMO.audiences.map((audience) => audience.id) },
      },
    });
    for (const audience of DEMO.audiences) {
      const fields = {
        orgId: DEMO.agency.id,
        brandId: audience.brand,
        name: audience.name,
        language: audience.language,
        dialect: audience.dialect,
        register: audience.register,
        platforms: [...audience.platforms],
        toneNotes: null,
        examplePosts: [],
        archivedAt: null,
      };
      await tx.audience.upsert({
        where: { id: audience.id },
        create: { id: audience.id, ...fields },
        update: fields,
      });
    }

    // Kits on other demo brands go; the café's example kit comes back as it was.
    const kit = DEMO.brandKit;
    await tx.brandKit.deleteMany({
      where: { orgId: { in: [DEMO.agency.id, DEMO.business.id] }, brandId: { not: kit.brand } },
    });
    const kitFields = {
      voice: kit.voice,
      voiceDo: [...kit.voiceDo],
      voiceDont: [...kit.voiceDont],
      bannedPhrases: [...kit.bannedPhrases],
      rules: [...kit.rules],
      hashtagLimit: kit.hashtagLimit,
      colors: [],
      fonts: [],
      imageStyle: null,
      competitors: [],
    };
    await tx.brandKit.upsert({
      where: { brandId_orgId: { brandId: kit.brand, orgId: DEMO.agency.id } },
      create: { orgId: DEMO.agency.id, brandId: kit.brand, ...kitFields },
      update: kitFields,
    });

    // The demo brains start unreviewed (P1-08).
    await tx.brainReview.deleteMany({
      where: { orgId: { in: [DEMO.agency.id, DEMO.business.id] } },
    });

    // The demo brands start without monthly plans, so the demo shows the strategist write one.
    // Cycles (with their ideas and posts) go with them.
    await tx.cycle.deleteMany({
      where: { orgId: { in: [DEMO.agency.id, DEMO.business.id] } },
    });
    await tx.strategyPlan.deleteMany({
      where: { orgId: { in: [DEMO.agency.id, DEMO.business.id] } },
    });

    // The demo organisations start at level 1 for everything and unpaused (P0-22).
    const demoOrgs = { orgId: { in: [DEMO.agency.id, DEMO.business.id] } };
    await tx.autonomySetting.deleteMany({ where: demoOrgs });
    await tx.autonomyPause.deleteMany({ where: demoOrgs });
  });

  return summary;
}
