import type { JWTPayload } from 'jose';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';

type SigningKey = Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];

export const ISSUER = 'https://test-project.supabase.co/auth/v1';

/** A stand-in for a Supabase project's signing key and JWKS, made fresh for each test run. */
export async function testSigner() {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'ES256', use: 'sig' };
  const keys = createLocalJWKSet({ keys: [jwk] });

  /** A token as Supabase issues it, with any claim or header overridden. */
  async function sign(
    claims: JWTPayload & { email?: unknown } = {},
    options: { key?: SigningKey; alg?: string; expiresIn?: string } = {},
  ): Promise<string> {
    const subject = typeof claims.sub === 'string' ? claims.sub : crypto.randomUUID();
    return new SignJWT({ email: `${subject}@example.test`, role: 'authenticated', ...claims })
      .setProtectedHeader({ alg: options.alg ?? 'ES256', kid: 'test-key', typ: 'JWT' })
      .setIssuer(claims.iss ?? ISSUER)
      .setAudience(claims.aud ?? 'authenticated')
      .setSubject(subject)
      .setIssuedAt()
      .setExpirationTime(options.expiresIn ?? '1h')
      .sign(options.key ?? privateKey);
  }

  return { keys, sign };
}
