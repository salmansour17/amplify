import type { PrismaClient } from '@amplify/db';
import { describe, expect, it, vi } from 'vitest';
import { DemoAuthenticator, demoSignInEnabled } from '../../src/tenancy/index.js';

// Demo sign-in (ADR 17) must sign in only seeded `.example` users, and only where it is allowed.

describe('DemoAuthenticator', () => {
  const id = '019aee00-0000-7000-8000-000000001001';
  const findUnique = vi.fn(({ where }: { where: { email: string } }) =>
    Promise.resolve(where.email === 'owner@agency.example' ? { id } : null),
  );
  const auth = new DemoAuthenticator({ user: { findUnique } } as unknown as PrismaClient);

  it('signs in a seeded demo user, ignoring case', async () => {
    expect(await auth.authenticate('Bearer demo:Owner@Agency.example')).toEqual({ userId: id });
  });

  it('signs in nobody else', async () => {
    for (const header of [
      undefined,
      '',
      'Bearer demo:',
      'demo:owner@agency.example',
      'Bearer demo:someone@agency.example',
      'Bearer demo:owner@gmail.com',
      'Bearer demo:owner@agency.example.com',
      'Bearer demo:owner@agency.example extra',
      'Bearer a.b.c',
    ]) {
      expect(await auth.authenticate(header), String(header)).toBeNull();
    }
    expect(findUnique).not.toHaveBeenCalledWith({
      where: { email: 'owner@gmail.com' },
      select: { id: true },
    });
  });
});

describe('demoSignInEnabled', () => {
  it('is on only when asked for, outside production, without Supabase', () => {
    expect(demoSignInEnabled({ DEMO_SIGN_IN: 'true' })).toBe(true);
    expect(demoSignInEnabled({})).toBe(false);
    expect(demoSignInEnabled({ DEMO_SIGN_IN: '1' })).toBe(false);
    expect(demoSignInEnabled({ DEMO_SIGN_IN: 'true', NODE_ENV: 'production' })).toBe(false);
    expect(demoSignInEnabled({ DEMO_SIGN_IN: 'true', SUPABASE_URL: 'https://x.supabase.co' })).toBe(
      false,
    );
  });
});
