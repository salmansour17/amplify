import { AutonomyFeature } from '@amplify/db';
import { AUTONOMY_FEATURES } from '@amplify/shared';
import { describe, expect, it } from 'vitest';

describe('autonomy features', () => {
  it('match the database enum, so the web app and the database name the same actions', () => {
    expect([...AUTONOMY_FEATURES].sort()).toEqual(Object.values(AutonomyFeature).sort());
  });
});
