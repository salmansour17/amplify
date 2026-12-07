import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Platform, Register } from '@amplify/db';
import { DIALECTS, PLATFORMS, REGISTERS } from '@amplify/shared';
import { describe, expect, it } from 'vitest';
import { CreateAudienceInput, UpdateAudienceInput } from './audiences.js';

const migrations = fileURLToPath(new URL('../../../db/prisma/migrations/', import.meta.url));

describe('audience input', () => {
  it('cannot be saved without a language and a dialect of that language', () => {
    const ok = { name: 'Students', language: 'ar', dialect: 'ar-JO' };
    expect(CreateAudienceInput.safeParse(ok).success).toBe(true);
    for (const bad of [
      { name: 'Students', dialect: 'ar-JO' },
      { name: 'Students', language: 'ar' },
      { name: 'Students', language: 'ar', dialect: '' },
      { name: 'Students', language: 'ar', dialect: 'en-GB' },
      { name: 'Students', language: 'en', dialect: 'ar-EG' },
      { ...ok, platforms: ['instagram', 'instagram'] },
      { ...ok, examplePosts: ['1', '2', '3', '4', '5', '6'] },
    ]) {
      expect(CreateAudienceInput.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });

  it('needs a dialect in the same change as a new language', () => {
    expect(UpdateAudienceInput.safeParse({ language: 'en' }).success).toBe(false);
    expect(UpdateAudienceInput.safeParse({ language: 'en', dialect: 'en-GB' }).success).toBe(true);
    expect(UpdateAudienceInput.safeParse({}).success).toBe(false);
  });

  it('offers the same choices as the database', () => {
    expect([...PLATFORMS].sort()).toEqual(Object.values(Platform).sort());
    expect([...REGISTERS].sort()).toEqual(Object.values(Register).sort());
    const folder = readdirSync(migrations).find((name) => name.endsWith('_audiences'));
    const sql = readFileSync(`${migrations}${folder ?? ''}/migration.sql`, 'utf8');
    for (const [language, dialects] of Object.entries(DIALECTS)) {
      const list = dialects.map((d) => `'${d}'`).join(', ');
      expect(sql).toContain(`(language = '${language}' AND dialect IN (${list}))`);
    }
  });
});
