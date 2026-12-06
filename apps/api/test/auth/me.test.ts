import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo } from '@amplify/db';
import { generateKeyPair } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { DB, SupabaseAuthenticator } from '../../src/tenancy/index.js';
import { startApp } from '../isolation/setup.js';
import { ISSUER, testSigner } from './tokens.js';

// Sign-in over HTTP with the real guard and a real database (P0-14).
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

describe.skipIf(!url)('GET /api/me with Supabase tokens', () => {
  let app: INestApplication;
  let signer: Awaited<ReturnType<typeof testSigner>>;
  let base: string;

  beforeAll(async () => {
    signer = await testSigner();
    app = await startApp(
      { imports: [AppModule] },
      (db) => new SupabaseAuthenticator({ issuer: ISSUER, keys: signer.keys, db }),
    );
    await seedDemo(app.get<PrismaClient>(DB));
    base = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
  });

  const me = (authorization?: string) =>
    fetch(`${base}/api/me`, authorization ? { headers: { authorization } } : {});

  it('rejects requests without a valid token', async () => {
    const { privateKey } = await generateKeyPair('ES256');
    const bad = [
      undefined,
      'Bearer not-a-token',
      `Bearer ${await signer.sign({}, { expiresIn: '-1m' })}`,
      `Bearer ${await signer.sign({}, { key: privateKey })}`,
      `Bearer ${await signer.sign({ aud: 'anon' })}`,
    ];
    for (const authorization of bad) {
      expect((await me(authorization)).status, String(authorization)).toBe(401);
    }
  });

  it('answers a signed-in demo user with their organisations', async () => {
    const [agencyOwner] = DEMO.users;
    const token = await signer.sign({ sub: agencyOwner.id, email: agencyOwner.email });
    const response = await me(`Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: agencyOwner.id,
      email: agencyOwner.email,
      organizations: [{ id: DEMO.agency.id, name: DEMO.agency.name, role: 'owner' }],
    });
  });

  it('creates the user on their first request after sign-up', async () => {
    const id = crypto.randomUUID();
    const response = await me(
      `Bearer ${await signer.sign({ sub: id, email: `new-${id}@example.test` })}`,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id, organizations: [] });
    const db = app.get<PrismaClient>(DB);
    expect(await db.user.count({ where: { id } })).toBe(1);
  });
});
