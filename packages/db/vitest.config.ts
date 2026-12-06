import { defineConfig } from 'vitest/config';
import { workspaceAlias } from '../../vitest.shared.ts';

export default defineConfig({
  resolve: { alias: workspaceAlias },
  test: {
    environment: 'node',
    // The database tests share one database. One file at a time keeps them independent, and
    // works on Prisma's local Postgres (prisma dev), where every connection shares one session.
    fileParallelism: false,
  },
});
