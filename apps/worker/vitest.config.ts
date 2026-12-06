import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';
import { workspaceAlias } from '../../vitest.shared.ts';

// SWC keeps decorator metadata, which NestJS dependency injection needs.
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  resolve: { alias: workspaceAlias },
  // Database tests one file at a time, as in packages/db (Prisma's local Postgres shares a session).
  test: { environment: 'node', fileParallelism: false },
});
