import type { PrismaClient } from '@amplify/db';
import { SignJWT, generateKeyPair } from 'jose';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { SupabaseAuthenticator } from '../../src/tenancy/index.js';
import { ISSUER, testSigner } from './tokens.js';

// Every kind of bad token must sign nobody in (P0-14: protected routes reject bad tokens).
// The database is a stand-in here; test/auth/me.test.ts runs the same checks over HTTP.

describe('SupabaseAuthenticator', () => {
  const upsert = vi.fn().mockResolvedValue({});
  const db = { user: { upsert } } as unknown as PrismaClient;
  let signer: Awaited<ReturnType<typeof testSigner>>;
  let auth: SupabaseAuthenticator;

  beforeAll(async () => {
    signer = await testSigner();
    auth = new SupabaseAuthenticator({ issuer: ISSUER, keys: signer.keys, db });
  });

  it('signs in a valid token and mirrors the user', async () => {
    const id = crypto.randomUUID();
    const token = await signer.sign({ sub: id, email: 'Owner@Example.Test' });
    expect(await auth.authenticate(`Bearer ${token}`)).toEqual({ userId: id });
    expect(upsert).toHaveBeenCalledWith({
      where: { id },
      create: { id, email: 'owner@example.test' },
      update: { email: 'owner@example.test' },
    });
  });

  it('rejects a missing or malformed header', async () => {
    const token = await signer.sign();
    for (const header of [
      undefined,
      '',
      'Bearer',
      token,
      `Basic ${token}`,
      'Bearer a.b',
      `Bearer ${token} extra`,
    ]) {
      expect(await auth.authenticate(header), String(header)).toBeNull();
    }
  });

  it('rejects a token signed by another key', async () => {
    const { privateKey } = await generateKeyPair('ES256');
    expect(
      await auth.authenticate(`Bearer ${await signer.sign({}, { key: privateKey })}`),
    ).toBeNull();
  });

  it('rejects a token whose payload was changed after signing', async () => {
    const [header, , signature] = (await signer.sign()).split('.');
    const forged = Buffer.from(
      JSON.stringify({
        sub: crypto.randomUUID(),
        aud: 'authenticated',
        iss: ISSUER,
        exp: 9999999999,
      }),
    ).toString('base64url');
    expect(
      await auth.authenticate(`Bearer ${header ?? ''}.${forged}.${signature ?? ''}`),
    ).toBeNull();
  });

  it('rejects an expired token', async () => {
    expect(
      await auth.authenticate(`Bearer ${await signer.sign({}, { expiresIn: '-1m' })}`),
    ).toBeNull();
  });

  it('rejects another issuer or audience', async () => {
    const otherIssuer = await signer.sign({ iss: 'https://other-project.supabase.co/auth/v1' });
    const anonymous = await signer.sign({ aud: 'anon' });
    expect(await auth.authenticate(`Bearer ${otherIssuer}`)).toBeNull();
    expect(await auth.authenticate(`Bearer ${anonymous}`)).toBeNull();
  });

  it('rejects unsigned tokens and shared-secret algorithms', async () => {
    const unsigned = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(
      JSON.stringify({
        sub: crypto.randomUUID(),
        aud: 'authenticated',
        iss: ISSUER,
        exp: 9999999999,
      }),
    ).toString('base64url')}.`;
    const hs256 = await new SignJWT({ email: 'x@example.test' })
      .setProtectedHeader({ alg: 'HS256', kid: 'test-key' })
      .setIssuer(ISSUER)
      .setAudience('authenticated')
      .setSubject(crypto.randomUUID())
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode('a shared secret anyone could guess'));
    expect(await auth.authenticate(`Bearer ${unsigned}`)).toBeNull();
    expect(await auth.authenticate(`Bearer ${hs256}`)).toBeNull();
  });

  it('rejects a subject that is not a UUID, or a missing email', async () => {
    expect(await auth.authenticate(`Bearer ${await signer.sign({ sub: 'admin' })}`)).toBeNull();
    expect(await auth.authenticate(`Bearer ${await signer.sign({ email: undefined })}`)).toBeNull();
  });

  it('writes nothing for a rejected token', async () => {
    upsert.mockClear();
    await auth.authenticate(`Bearer ${await signer.sign({}, { expiresIn: '-1m' })}`);
    expect(upsert).not.toHaveBeenCalled();
  });
});
