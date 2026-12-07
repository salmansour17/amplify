# Amplify

**Your marketing co-founder.** Amplify knows your business, sets the marketing plan, does the work (strategy, content, publishing, and later leads, email and ads), checks in every day on WhatsApp, and never publishes without your yes. Built for small businesses and the agencies that serve them, in Arabic and English.

**Status:** Phase 0 (foundations) is done; Phase 1 (brand brain) is under way. The monorepo skeleton (task P0-01), CI (task P0-02), the module boundary test (task P0-03), the pull request template (task P0-04), design tokens (task P0-05), fonts with right-to-left support (task P0-06), the core components (task P0-07), the app shell (task P0-08), the logo assets (task P0-09), the first database schema with its migration (task P0-10), row-level security (task P0-11), demo data (task P0-12), the tenant isolation harness (task P0-13), sign-in with Supabase Auth (task P0-14) organisations with members and role guards (task P0-15) invitations by email (task P0-16) the audit log (task P0-17) the job queue between the API and the worker (task P0-18) staging infrastructure (task P0-19, see [docs/STAGING.md](docs/STAGING.md)) deploys from CI with pull request previews (task P0-20) logs, errors and traces with request ids (task P0-21) and autonomy levels with the pause switch (task P0-22) are in place. Phase 1 has begun: brands with the brand switcher (task P1-01), the facts ledger, whose facts expire and come back as questions (task P1-02), audiences, each with its own language and dialect (task P1-03), the brand kit with the text every agent reads (task P1-04), and the Claude client every agent calls through, with a usage record per call (task P1-05), and the brand brain review with its completeness score (task P1-08).

| Document | What it covers |
|---|---|
| [docs/PRD.md](docs/PRD.md) | Who it is for, what makes it different, MVP scope, plans |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System shape, modules, the cycle engine, guardrails, data model, hosting |
| [docs/ADR.md](docs/ADR.md) | Each decision with the alternatives rejected |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Phases, features and tasks with IDs and sizes |
| [AI_USAGE.md](AI_USAGE.md) | Every AI step, what it did and the founder's decision |
| [docs/brand/](docs/brand/) | Positioning, logo, colours, type and UI style (signed off) |
| [prototype/balesh-cycle-1/](prototype/balesh-cycle-1/) | The core loop run by hand for one real startup |

## Develop

Needs Node 22 (see `.nvmrc`).

```
npm install
cp .env.example .env   # then fill in the Supabase values (see "Sign-in" below)
npm run setup       # local Postgres in Docker, the migrations and the demo data
npm run typecheck
npm run lint        # ESLint, then a check that no file contains an em or en dash
npm test
npm run build
npm run dev -w @amplify/web   # the app at http://localhost:5173, the components at /design
npm run db:up         # local Postgres in Docker (docker-compose.yml)
npm run db:migrate    # apply the migrations; database tests run when DATABASE_URL is set
npm run db:seed       # the demo data again (safe to repeat)
npm run brand-assets   # redraw the icons and social preview after a logo change (needs Chrome or Edge)
```

| Workspace | What it is |
|---|---|
| `apps/web` | React and Vite single-page app, Arabic first, right to left |
| `apps/api` | NestJS HTTP API under `/api` (health check at `/api/health`); the tenant guard and the isolation harness that calls every endpoint as another organisation |
| `apps/worker` | NestJS standalone worker for jobs and schedules |
| `packages/shared` | Types and schemas shared by every app |
| `packages/core` | Domain modules (ARCHITECTURE section 3) |
| `packages/agents` | Agent prompts, schemas, guardrails, evals and the model config |
| `packages/integrations` | Social platforms, WhatsApp, Stripe, email, storage |
| `packages/ui` | Design system: tokens, Tailwind theme and React components in the Soft studio style |
| `packages/db` | Prisma schema, migrations, row-level security and the database client (`withTenant`) |
| `tests` | Repository-wide tests: module and workspace boundaries, logical CSS |

Work happens on one branch per roadmap task, named after its ID (for example `p1-14-facts-ledger-expiry`), and reaches `main` through a pull request that uses the template in `.github/pull_request_template.md`. CI (`.github/workflows/ci.yml`) runs the same checks on every pull request and every push to `main`: format, lint, typecheck, test and build, against a clean Postgres that every migration must apply to.

Packages are written in TypeScript and compiled to `dist` by `npm run build`. During tests, type checks and the web build, apps read sibling packages straight from `src`, so nothing has to be built first. `npm install` also generates the Prisma client into `packages/db/src/generated` (not committed). To change the schema, edit `packages/db/prisma/schema.prisma` and run `npm run migrate:dev -w @amplify/db -- --name what-changed`; CI fails if the schema and the migrations disagree.

The demo data (`packages/db/src/seed.ts`) is one agency, "Demo agency", with three brands (Balesh from the prototype, "Example café" and "Example clinic"), and one business, "Demo business", with "Example shop". It has four demo users: the agency's owner, editor and client reviewer, and the business owner. Everything except Balesh is a labelled placeholder, and the ids are fixed, so running the seed again restores the demo without duplicates. It refuses to run when `NODE_ENV` is `production`. The demo users have no Supabase accounts. To show the app locally without Supabase, set `DEMO_SIGN_IN=true` and `VITE_DEMO_SIGN_IN=true` in `.env` and leave the Supabase values empty: the sign-in page then offers one button per demo user (ADR 17). Never set them on staging or production.

### Run the demo

After `npm run setup` once, `npm run demo` builds the API and starts it with the web app, with demo sign-in on and Supabase off (ADR 17). Open http://localhost:5173 and choose who to sign in as. Without `ANTHROPIC_API_KEY` the agents use their prepared demo output, labelled as such (ADR 18). The loop to show: Today, then Strategy (write and approve next month's plan), then Cycles (start next week's cycle, choose ideas, approve the drafts), then Calendar and Today again. `npm run db:seed` resets the demo. Never use it on staging or production.

### Sign-in

Sign-in uses a Supabase project. Put its values in `.env` at the repository root (never in a commit):

- `SUPABASE_URL` and `VITE_SUPABASE_URL`: the project URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: the publishable (anon) key. Never the secret key.

In the Supabase dashboard:

1. Under JWT Keys, use JWT signing keys (asymmetric), not the legacy secret. The API refuses tokens signed with a shared secret.
2. Under Authentication, URL Configuration, set the Site URL to `http://localhost:5173` and add `http://localhost:5173/**` to the Redirect URLs, so magic links, email confirmation and Google come back to the app.
3. For Google, enable the Google provider with a client id and secret from Google Cloud, and add the callback URL Supabase shows there to the Google client.

Then run the API (`npm run build`, then `npm run start -w @amplify/api`) and the web app (`npm run dev -w @amplify/web`).
