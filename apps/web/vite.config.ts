import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { workspaceAlias } from '../../vitest.shared.ts';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: workspaceAlias },
  // One .env at the repository root for every app; only VITE_ variables reach the browser.
  envDir: '../..',
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3000' },
  },
  test: { environment: 'jsdom' },
});
