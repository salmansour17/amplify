// Runs the local demo (ADR 17 and 18): builds the API, then starts it and the web app with demo
// sign-in on and Supabase off, so the seeded demo users sign in with one click. Without
// ANTHROPIC_API_KEY the agents use their prepared demo output. Uses the database in DATABASE_URL
// (or .env); run `npm run setup` once first, and `npm run db:seed` to start the demo afresh.
// Never for staging or production.
import { spawn, spawnSync } from 'node:child_process';

if (process.env.NODE_ENV === 'production') {
  console.error('The demo does not run in production.');
  process.exit(1);
}

const env = {
  ...process.env,
  DEMO_SIGN_IN: 'true',
  VITE_DEMO_SIGN_IN: 'true',
  // Set here, so the values in .env do not apply: demo sign-in only works without Supabase.
  SUPABASE_URL: '',
  VITE_SUPABASE_URL: '',
  VITE_SUPABASE_PUBLISHABLE_KEY: '',
};
const options = { stdio: 'inherit', env, shell: true };

const build = spawnSync('npx', ['tsc', '-b', 'apps/api/tsconfig.build.json'], options);
if (build.status !== 0) process.exit(build.status ?? 1);

const children = [
  // The web app passes /api to port 3000 (apps/web/vite.config.ts), whatever PORT says.
  spawn('npm', ['run', 'start', '-w', '@amplify/api'], {
    ...options,
    env: { ...env, PORT: '3000' },
  }),
  spawn('npm', ['run', 'dev', '-w', '@amplify/web'], options),
];
const stop = () => {
  for (const child of children) child.kill();
};
for (const child of children) {
  child.on('exit', (code) => {
    stop();
    process.exitCode = code ?? 0;
  });
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
console.log('Demo: open http://localhost:5173 and choose who to sign in as.');
