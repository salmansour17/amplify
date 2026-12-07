# Amplify: architecture

Status: **proposed**, 2026-12-04. Each choice here has an entry in [`ADR.md`](ADR.md) with what was rejected and why. Nothing is built yet.

## 1. Shape of the system

A **modular monolith** in one TypeScript monorepo: one API process and one worker process built from the same modules, one Postgres database, and a React web app. Modules have hard boundaries (enforced by a test, as in the Rahmeh project) so any of them can become its own service later without a rewrite.

```mermaid
flowchart LR
  subgraph Clients
    W[Web app<br/>React SPA]
    R[Client reviewer<br/>magic link]
  end
  subgraph Amplify
    API[API<br/>NestJS]
    WK[Worker<br/>NestJS standalone]
    DB[(Postgres<br/>data + job queue)]
    ST[(Object storage<br/>media)]
  end
  subgraph External
    AN[Claude API<br/>Messages + web search]
    META[Meta Graph API<br/>Instagram, Facebook]
    LI[LinkedIn API]
    TT[TikTok API<br/>later]
    PAY[Billing provider]
    MAIL[Email provider]
    WA[WhatsApp Business<br/>Cloud API]
  end
  W -->|HTTPS, JWT| API
  R -->|HTTPS, signed token| API
  API --> DB
  API --> ST
  API -->|enqueue| DB
  WK -->|poll jobs| DB
  WK --> ST
  WK --> AN
  WK --> META
  WK --> LI
  WK --> WA
  WA -->|replies, webhooks| API
  WK -.-> TT
  API --> PAY
  PAY -->|webhooks| API
  WK --> MAIL
```

**Why two processes from one codebase.** The API must answer in milliseconds. A cycle runs for minutes (web research, several model calls, image rendering) and publishing must fire at exact times. Those run in the worker, which pulls jobs from a queue stored in the same Postgres database. Both processes import the same modules, so there is one place where each rule lives.

**The job queue, in place since P0-18.** pg-boss (ADR 3) in its own `pgboss` schema, wrapped by `createJobQueue` in `packages/db`, so the rest of the code names jobs, not pg-boss:

- Every job and its payload are listed in `JobPayloads` (`packages/db/src/queue.ts`). Payloads are plain JSON with ids, never secrets, since they stay in the database until deleted (a week after they finish).
- The API builds the queue as a sender, starts it with the app and sends jobs (it sends one `system.ping` each time it starts). `sendInTransaction` queues a job inside a Prisma transaction, so a state change and its next job commit together.
- The worker builds it as a worker: it also runs the queue's upkeep, and it takes every job with its handler from `apps/worker/src/jobs/handlers.ts`. A missing handler is a type error, and a test compares the handlers with the job list. A handler that throws is retried up to 5 times, with growing delays.
- The queue runs on the connection's own role, outside row-level security, and the application role cannot read the `pgboss` schema. A handler that needs tenant data opens `withTenant` itself.

## 2. Repository layout

```
amplify/
  apps/
    web/          React + Vite SPA (app, client review pages)
    api/          NestJS HTTP API, OpenAPI at /api/docs
    worker/       NestJS standalone app: job handlers, schedulers
  packages/
    core/         Domain modules (see section 3): entities, services, repositories, policies
    agents/       Agent definitions: prompts (versioned), output schemas, guardrail checks, evals
    shared/       Zod schemas, enums and API types used by web and api
    ui/           Design system: tokens, Tailwind preset, React components (Radix-based)
    db/           Prisma schema, migrations, seed, row-level-security SQL
    integrations/ Platform adapters (Meta, LinkedIn, TikTok), billing, email, storage
  infra/          Terraform and deploy config
  e2e/            Playwright tests
  docs/           PRD, architecture, decisions, roadmap, brand
  prototype/      The hand-run Balesh cycle that this product automates
```

npm workspaces, as in Jiwar. Node 22 LTS, TypeScript strict everywhere. Repository-wide tests, including the boundary test, live in `tests/`.

Which workspace may import which (checked by `tests/module-boundaries.test.ts`; rules in `tests/boundaries/rules.ts`):

- `shared` imports no other workspace; `db`, `agents`, `integrations` and `ui` import only `shared`.
- `core` imports `shared`, `db`, `agents` and `integrations`.
- `api` and `worker` import any package except `ui`.
- `web` imports only `shared` and `ui`, so server code never reaches the browser.
- No package imports an app. Every import of another workspace is declared in `package.json` and goes through its entry point, never a subpath or a relative path.

## 3. Modules

| Module | Owns | Talks to | Priority |
|---|---|---|---|
| `identity` | Users, organisations, memberships, roles, invitations, reviewer links, phone numbers and messaging consent | nothing | P0 |
| `brands` | The brand brain: facts ledger, offers, audiences with dialect, voice guide, guardrails, visual identity, competitors, learned preferences | `identity` | P0 |
| `onboarding` | Website and social crawl, onboarding interview, brand brain draft for review | `brands`, `research` | P0 |
| `research` | Evidence records (source URL, title, published date, retrieved date, excerpt), trend snapshots, research cache | `brands` | P0 |
| `strategy` | Monthly plans: goals, KPIs, pillars, channel mix, cadence, key dates; monthly reviews | `brands`, `research`, `analytics` | P0 |
| `cycles` | Weekly cycles, the state machine, agent runs, ideas, critic reviews, the disclosure log | `brands`, `strategy`, `research`, `content` | P0 |
| `content` | Content items, versions, slides, captions, hashtags, data requests, media renders | `brands` | P0 |
| `approvals` | Approval requests, decisions, comments, audit trail | `content`, `identity` | P0 |
| `scheduling` | Calendar slots, publish jobs, posting-time rules | `content`, `approvals`, `channels` | P0 |
| `channels` | Connected social accounts, encrypted tokens, publish and insights adapters | `integrations` package | P0 |
| `briefings` | The daily recap: assembling yesterday's events and metrics, choosing the opportunity, delivering by WhatsApp or email, replies | `cycles`, `approvals`, `scheduling`, `analytics`, `leads` (read only) | P0 |
| `analytics` | Metric snapshots per post, account, audience and pillar; reports | `channels` | P1 |
| `competitors` | Tracked competitor accounts, post snapshots, weekly digests | `brands`, `research` | P1 |
| `leads` | Lead capture pages and forms, DM and WhatsApp keyword capture, lead inbox, pipeline stages, source attribution | `brands`, `channels` | P1 |
| `email` | Lists, consent, campaigns, sequences, sending, bounces and unsubscribes | `brands`, `content`, `leads` | P1 |
| `ads` | Ad accounts, campaigns drafted from posts, budgets, rules, spend ledger | `channels`, `analytics` | P2 |
| `opportunities` | Scheduled scans and the opportunities they raise | `research`, `competitors`, `analytics`, `strategy` | P2 |
| `autonomy` | Per-feature autonomy levels and rules, checked before any action | `identity` | P0 (levels 1 and 2), P2 (level 3) |
| `billing` | Plans, subscriptions, usage ledger (tokens, searches, renders, messages, cycles), limits | `identity` | P0 |
| `audit` | Append-only log of security-relevant actions | all write to it | P0 |

Rules (checked by `tests/module-boundaries.test.ts`, which also fails if `tests/boundaries/rules.ts` and the table above disagree):

- Each module is a folder in `packages/core/src`; nothing else sits there except the package `index.ts`.
- A module imports another module only through its public `index.ts` (written `../brands/index.js`), and only if the table above allows it. Every module may write to `audit`. No cycles.
- Only the owning module reads or writes its tables.
- Cross-module side effects go through domain events (an in-process event bus, persisted to an outbox table so the worker can react reliably).

## 4. The cycle engine

The prototype's four agents become a **workflow run by code**, not a free-roaming agent. Each step is one or a few Claude API calls with a typed output; the code decides what runs next. This keeps cost predictable, makes every step auditable, and makes the two human gates ordinary states.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Researching: start
  Researching --> Ideating
  Ideating --> CritiquingIdeas
  CritiquingIdeas --> AwaitingIdeaApproval
  AwaitingIdeaApproval --> Ideating: request changes
  AwaitingIdeaApproval --> Producing: approve ideas
  Producing --> CritiquingDrafts
  CritiquingDrafts --> Revising: fixes found
  Revising --> AwaitingDraftApproval
  CritiquingDrafts --> AwaitingDraftApproval: no fixes
  AwaitingDraftApproval --> Producing: request changes
  AwaitingDraftApproval --> Scheduled: approve drafts
  Scheduled --> [*]
  Researching --> Failed
  Ideating --> Failed
  Producing --> Failed
  Failed --> Researching: retry from last good step
```

How it runs:

1. Each state transition is a row update plus a job on the queue, in one database transaction (no lost or doubled steps).
2. Each agent step writes an **agent run** record: agent, model, prompt version, input references, output, tokens, cost, latency, status. The disclosure log is a view over agent runs and approval decisions, so it can never drift from what happened.
3. Outputs are validated twice: by the JSON schema (structured outputs), then by the **guardrail engine** (section 5). A failed check either triggers one automatic repair call or marks the item for a human.
4. Humans can edit any idea or draft between steps. Edits are new versions, never overwrites.

### Agents

| Agent | Input | Output (schema in `packages/agents`) | Claude features |
|---|---|---|---|
| Research | Brand kit, segments, markets, dates | Trends, talking points, phrases, competitor notes, dates; each with evidence or `ai_inference` | Web search server tool (`web_search_20260209`), which returns cited, dated results |
| Ideation | Research brief, brand kit, past performance | N ideas, each tied to one segment and to evidence ids | Structured outputs |
| Critic | Ideas or drafts, rubric, brand kit | Scores per criterion, flags, verdicts, fixes | Structured outputs; separate prompt so it does not grade its own work |
| Production | Approved ideas, brand kit, format specs | Drafts per format: slides with visual direction, scripts with timings, captions per language, hashtags, CTA, data requests | Structured outputs, streaming for long drafts |

Model use: every step defaults to `claude-opus-5-5` with adaptive thinking, configured per step in one file so a cheaper model can be tried per step once the eval suite shows it holds quality. The brand kit and system prompts are stable prefixes, so prompt caching cuts the cost of repeated calls within a cycle. Steps that are not waiting on a person (overnight research refresh, bulk re-scoring) go through the Message Batches API at half price. Refusals are handled with the API's server-side fallback option, and logged.

In place since P1-05 (ADR 16): `ClaudeClient.run(call)` in `packages/agents/src/client.ts` is the only way an agent calls Claude. `packages/agents/src/models.ts` is the one config: the steps (`onboarding`, `research`, `strategist`, `ideation`, `critic`, `production`, `briefing`), the model, effort and token ceiling of each, the server-side fallback setting (`"default"`), the retry count (3) and list prices; `tests/model-ids.test.ts` fails if a model id appears anywhere else. A call streams, sends the brand context and then the agent's instructions as two cached system blocks, constrains the answer to a zod schema when one is given and checks it again, and returns `{ ok, output, usage }` or `{ ok: false, reason, usage }` with `reason` one of `refused`, `truncated`, `invalid_output` or `error`. The usage record carries the model asked for and the one that answered, tokens summed over every model that ran, the cost from list prices, latency, stop reason, refusal category and request id; it becomes the `agent_run` row when cycles arrive.

In place since P1-09 (ADR 18): the strategist (`packages/agents/src/strategist.ts`) writes a monthly plan against `StrategyPlanSchema`; without a Claude key the API uses `demoPlan`, built by code from the brand context. `checkPlan` (`packages/agents/src/guardrails/plan.ts`) flags key dates without a source or outside the month, numbers no checked fact supports, and unknown audiences. Plans live in `strategy_plans`, owned by the `strategy` module: draft, edited, approved, reopened.

In place since the demo batch (ADR 18), a thin version of this engine: `cycles` owns `cycles` and `cycle_ideas`, `content` owns `content_items`. Starting a cycle needs an approved plan; ideation and the critic run (Claude, or the demo writers in `packages/agents/src/cycle.ts`), and the cycle waits at gate 1 with the critic's picks selected. Approving ideas runs production; each draft passes `checkDraft` (banned phrases, hashtag limit, numbers without a checked fact, platform caption limits) and the cycle waits at gate 2. Approving drafts schedules them across the week. Agents run in the API between transactions, not yet on the queue; there are no agent run records, retries or server-sent events yet (P2-08, P2-09). The calendar and Today read approved posts and the cycles waiting at a gate.

### Above the cycle: strategy and the brand brain

```mermaid
flowchart LR
  ON[Onboarding] --> BB[(Brand brain)]
  BB --> ST[Monthly strategy]
  ST --> CY[Weekly cycles]
  CY --> PUB[Publish]
  PUB --> AN[Analytics]
  AN --> BB
  AN --> ST
  AN --> BR[Daily recap]
  CY --> BR
```

The strategist runs once a month (and on demand). Its plan sets the pillars, audiences, cadence and dates each weekly cycle works from, so cycles stop being one-off weeks. Approvals, edits and results write back to the brand brain as learned preferences ("this owner always shortens hooks", "carousels beat reels for this audience"), which every agent reads.

### The daily recap

1. A scheduled job per organisation fires at the owner's chosen local time.
2. `briefings` collects yesterday's events and metrics from the other modules into a typed summary. **Numbers come from the database only.** The model may choose which items matter and write the wording, but every figure is inserted from the summary, never generated.
3. The text is filled into a pre-approved WhatsApp template (or email if the owner prefers or WhatsApp fails).
4. Buttons carry signed, expiring links into the app. Replies such as "stop" or a question go to an inbound webhook; questions get an answer in the app's co-founder chat and a short reply on WhatsApp.

### Autonomy

Every action that publishes, sends or spends asks the `autonomy` module first. Level 1 (suggest) and level 2 (act with approval) exist from P0; level 3 (act within rules) is built with ads in P2. A single pause switch per organisation stops all outgoing actions.

In place since P0-22. `autonomy.decide(tx, orgId, action)` checks the pause switch (`autonomy_pauses`), then the level for the action's feature (`autonomy_settings`; no row means level 1). Level 1 refuses everything; level 2 allows an item that a current member of the organisation approved. An allowed action gets an `OutgoingPermit` (type in `@amplify/shared`), and `requirePermit` turns a refusal into a 403 with the code `autonomy_paused`, `autonomy_suggest_only` or `autonomy_needs_approval`. Every adapter in `packages/integrations` that publishes, sends or spends takes a permit as an argument, so no outgoing action can skip the check, and `tests/permits.test.ts` fails if anything outside the autonomy module makes one. The routes: `GET /api/orgs/:orgId/autonomy` (reviewer), `PATCH` the same (owner; level 3 answers `level_not_available` until P2), `POST /api/orgs/:orgId/pause` (editor: stopping is easy) and `POST /api/orgs/:orgId/resume` (admin). Level changes, pauses and resumes are in the audit log.

### Brands and the workspace

Since P1-01 the `brands` module holds the brands themselves: `GET` and `POST /api/orgs/:orgId/brands` (reviewer reads, editor adds), `GET` and `PATCH .../brands/:brandId` (editor changes), and `POST .../brands/:brandId/archive` and `/restore` (admin). Archiving keeps everything; a business account has one active brand (`brand_limit`), an agency one per client. In the web app, `WorkspaceProvider` reads `/api/me` and the organisation's brands with TanStack Query and keeps the chosen organisation and brand on the device (`localStorage`); the brand switcher, the chat line and every brand-scoped page read it. Someone in no organisation is asked to create one.

Since P1-04 each brand has one kit (`brand_kits`, row-level security, no row means an empty kit): the voice in a few sentences, what the voice does and never does, banned phrases, rules for every draft, a hashtag limit, colours as `#RRGGBB`, fonts, image style and up to 10 competitors. `GET` and `PUT /api/orgs/:orgId/brands/:brandId/kit` (reviewer reads, editor saves the whole kit at once; in the audit log as `brand_kit.updated`). **Every agent sees the brand the same way:** `brands.brandContext` gathers the brand, its kit, its active audiences and only its usable facts, and `renderBrandContext` in `packages/agents` turns that into the stable first part of every agent prompt, with a line that tells the agent the brand's text is information, not instructions. `GET .../context` returns that exact text, and the Brand brain page shows it under "What agents see". Agents never read the brand tables themselves.

Since P1-08 the brain is reviewed section by section (`packages/core/src/brands/review.ts`, table `brain_reviews` with row-level security): basics, facts, audiences, voice, guardrails, visual identity and competitors. Each section is `empty`, `unconfirmed`, `confirmed` or `changed`. Confirming stores a SHA-256 fingerprint of the section as it is, so any later edit to that section, and only that section, shows as `changed`. Facts count as filled only with at least one usable fact and no open questions, and cannot be confirmed while questions are open (`questions_open`). The completeness score is half for each filled section and half for each section confirmed as it is now, from 0 to 100. `GET /api/orgs/:orgId/brands/:brandId/review` (reviewer) and `POST .../review/:section/confirm` (admin and owner; in the audit log as `brain.section_confirmed`). The Brand brain page opens on a Review tab with the score, each section's state, Confirm, and Edit, which goes to the tab where the section is changed.

## 5. Guardrail engine

Deterministic checks in `packages/agents/guardrails`, run on every agent output before anyone sees it. They are the product's promise, so they are tested like business logic.

| Check | Rule |
|---|---|
| Numbers | Every number, percentage or count in a draft must match a fact in the brand's ledger, or be turned into a data request. |
| Names and quotes | Partner names, testimonials and quotes must come from the ledger. Otherwise: data request. |
| Evidence | Every research item has a source URL and a retrieved date, or carries the `ai_inference` label. Dead or off-domain links are flagged. |
| Segment isolation | Every idea and draft targets exactly one segment. |
| Language and dialect | Arabic text for a segment is checked for the segment's dialect and for formal register where informal is required (model-graded, with examples per dialect). |
| Brand rules | Banned words and phrases, tone rules and hashtag limits from the brand kit. |
| Platform limits | Caption length, hashtag count, slide count, video length per platform. |

In place since P1-04: the brand rules check, `checkBrandRules(text, kit)` in `packages/agents/src/guardrails/brand-rules.ts`. It finds banned phrases as whole words, whatever the case, with Arabic diacritics, the tatweel and interchangeable letter forms (alef with hamza, alef maqsura, taa marbuta) folded, and counts hashtags in any script against the kit's limit. Nothing calls it yet: the cycle that produces drafts arrives with the agents.

## 6. Data model (core tables)

Every tenant-owned table has `org_id`. Postgres row-level security policies restrict every query to the caller's organisation, as a second wall behind the application's own checks.

```mermaid
erDiagram
  ORGANIZATION ||--o{ MEMBERSHIP : has
  USER ||--o{ MEMBERSHIP : has
  ORGANIZATION ||--o{ BRAND : owns
  BRAND ||--o{ FACT : "facts ledger"
  BRAND ||--o{ SEGMENT : "audiences"
  BRAND ||--o{ CHANNEL : "connected accounts"
  BRAND ||--o{ CYCLE : runs
  CYCLE ||--o{ AGENT_RUN : logs
  CYCLE ||--o{ IDEA : proposes
  IDEA ||--o{ CRITIC_REVIEW : scored_by
  IDEA ||--o| CONTENT_ITEM : becomes
  CONTENT_ITEM ||--o{ CONTENT_VERSION : versions
  CONTENT_ITEM ||--o{ APPROVAL : decided_by
  CONTENT_ITEM ||--o{ DATA_REQUEST : needs
  CONTENT_ITEM ||--o{ PUBLICATION : published_as
  CYCLE ||--o{ EVIDENCE : cites
  IDEA }o--o{ EVIDENCE : based_on
  SEGMENT ||--o{ IDEA : targets
  ORGANIZATION ||--o{ USAGE_EVENT : meters
```

In place since P0-10 (`packages/db/prisma/schema.prisma`): `users` (the id is the Supabase Auth user id), `organizations` (a business or an agency), `memberships` (one role per user and organisation: owner, admin, editor, reviewer), `invitations` (P0-16), `brands` and `audit_events`. Conventions: snake_case tables and columns, UUID version 7 ids made by the application, `timestamptz` times. `audit_events` is append-only: a database trigger rejects updates, deletes and truncation, and an organisation with audit events cannot be deleted. Row-level security (P0-11) works like this:

- Every table enables and forces row-level security. The application queries through `withTenant(db, { orgId, userId }, work)` from `@amplify/db`, which opens a transaction, sets `app.org_id` and `app.user_id` for that transaction only, and switches to the role `amplify_app`. That role cannot bypass row-level security, so a query with no tenant set sees no rows and cannot write any.
- Policies: brands, memberships and audit events belong to the current organisation. A user can also read their own memberships and the organisations they belong to (for the organisation switcher), and the members of the current organisation. `withUser` covers the moment after sign-in, before an organisation is chosen.
- Creating organisations and users, writing audit events with no organisation, migrations and the seed run on the connection's own role, outside `withTenant`. These system paths must stay few and reviewed.
- A new table needs `ENABLE` and `FORCE ROW LEVEL SECURITY`, policies for `amplify_app` and grants; a test fails otherwise.
- On Supabase, check during P0-19 that the connecting role can `SET ROLE amplify_app` and that the role owning the tables bypasses row-level security for the system paths.

Key fields worth fixing early:

- `fact`: claim, value, unit, source, verified_by, verified_at, expires_at. Facts expire so stale numbers resurface as data requests.
  - In place since P1-02 (`packages/core/src/brands/facts.ts`, table `facts`, with row-level security and a foreign key on `(brand_id, org_id)` so a fact cannot point at another organisation's brand). A fact is `verified` (checked by a person and not past `expires_at`), `unverified` (found by an agent or the crawl with `proposeFact`, never confirmed), `expired` or `retired`. Agents read only `usableFacts`, the verified ones. `factQuestions` turns expired facts (oldest first) and unverified ones into questions. A person adding a fact verifies it, good for 90 days unless they say otherwise (1 to 730 days, or never); confirming keeps the same length, a correction verifies it again, and retiring keeps it to explain past drafts. Routes under `/api/orgs/:orgId/brands/:brandId`: `GET facts` (`?retired=true`), `GET questions` (reviewer), `POST facts`, `PATCH facts/:id`, `POST facts/:id/confirm`, `POST facts/:id/retire` (editor), each change in the audit log. The Brand brain page shows the questions first (Still true, It changed, No longer true), then the facts with their status.
- `segment`: name, language, dialect (`ar-JO`, `ar-EG`, ...), register, platforms, tone notes, example posts.
  - In place since P1-03 as the table `audiences` (`packages/core/src/brands/audiences.ts`), with row-level security and the same `(brand_id, org_id)` foreign key as facts. Language and dialect are required, and the dialect must be one of the language's (`DIALECTS` in `@amplify/shared`: `ar-JO`, `ar-EG`, `ar-SA`, `ar-AE`, `ar-MSA`, `en-GB`, `en-US`). The input schema, the API and a database `CHECK` all refuse a mismatch, and a test keeps the `CHECK` and `DIALECTS` the same. Register is formal, neutral or casual; platforms come from `PLATFORMS`; up to 5 example posts. Audiences are archived, not deleted. Routes under `/api/orgs/:orgId/brands/:brandId/audiences`: read for reviewers; add, change, archive and restore for editors, each in the audit log. The Brand brain page has an Audiences tab next to Facts.
- `agent_run`: agent, model, prompt_version, input_refs, output (JSONB), input_tokens, output_tokens, cache_read_tokens, cost_usd, latency_ms, status, error.
- `content_version`: format, body (JSONB, schema per format), captions per locale, hashtags, cta, created_by (user or agent run).
- `approval`: decision, actor (user or reviewer link), comment, version id. An approval is tied to a version, so editing after approval resets the status.

## 7. Web app

React, Vite, TypeScript, TanStack Router (typed routes) and TanStack Query, Tailwind with the Amplify tokens from `packages/ui`, Radix primitives for accessible menus, dialogs and popovers, react-i18next with full RTL. Same base as Jiwar, plus a typed router because this app has many nested screens.

Main screens: Calendar, Cycles (the workspace view of a run), Studio (draft editor with live slide previews), Approvals inbox, Brand kit, Channels, Analytics, Settings and billing. Client reviewers get a minimal approval page with no navigation.

The app shell (`apps/web/src/shell`) frames every signed-in page: a sidebar with the logo, the brand switcher and the sections (Today, Strategy, Cycles, Calendar, Approvals, Brand brain, Analytics), a top bar with the page title, the page, and the co-founder chat line at the bottom. From 1024px the sidebar is fixed; below that it opens as a drawer from the start of the line. Routes are code-based TanStack Router routes in `apps/web/src/router.tsx`; sections not built yet show which phase builds them.

## 8. Integrations

Each platform is an adapter behind one interface (`publish`, `refreshToken`, `fetchInsights`, `limits`), so adding TikTok or X is a new file, not a change to scheduling.

| Platform | API | Gate before we can use it |
|---|---|---|
| Instagram, Facebook | Meta Graph API (content publishing, insights) | Meta business verification and app review |
| LinkedIn | Posts API, organization pages | LinkedIn Community Management API access request |
| TikTok | Content Posting API | TikTok app audit |
| WhatsApp | WhatsApp Business Platform (Cloud API), templates and webhooks | Meta business verification, a dedicated phone number, template approval; charged per template message |
| Email | A transactional and bulk email provider (for example Amazon SES or Resend), not chosen yet; until then invitation emails go to the API's log (P0-16) | Domain authentication (SPF, DKIM, DMARC) per sending brand |
| Ads (P2) | Meta Marketing API, then Google Ads and TikTok Ads | Each platform's developer access review |

These reviews take weeks and need a working app and a privacy policy, so they start in phase 0. Until each is granted, that platform uses assisted publishing.

Tokens are stored encrypted (AES-256-GCM, envelope encryption with a key held outside the database) and refreshed by the worker before they expire.

**Media rendering.** Carousel slides are rendered from brand templates (HTML and CSS) to PNG with headless Chromium in the worker. Chromium shapes Arabic text correctly, which lighter renderers do not.

## 9. Security and privacy

- Auth: Supabase Auth (email and password, magic links, Google sign-in), JWT verified in the API. Behind an `identity` interface so SSO for agencies can be added later. In place since P0-14:
  - The web app signs in with `@supabase/supabase-js` (PKCE flow) on `/sign-in` and `/sign-up`. Every page in the shell needs a session, and signing out returns to `/sign-in`.
  - The API's `SupabaseAuthenticator` (with `jose`) accepts only a bearer token signed with the project's asymmetric signing keys (fetched from its JWKS), issued by the project, for `authenticated` users, unexpired, with a UUID subject and an email. Anything else is 401. The project must use JWT signing keys, not the legacy shared secret.
  - The first request after sign-up creates the user's row in `users`, keyed by the Supabase user id. `GET /api/me` returns the user and their organisations.
  - Without `SUPABASE_URL` the API signs nobody in, and without the `VITE_` keys the web app says that sign-in is not set up.
- Authorisation: role guards on every route (owner, admin, editor, reviewer), plus brand-level access for agencies, plus database row-level security. In place since P0-15:
  - Roles rank reviewer, editor, admin, owner (`identity.roleAtLeast` in `packages/core`). Every organisation route declares the lowest role that may use it with `@RequireRole()`. `TenancyGuard` answers 403 to a member below it, and also 403 (with a log line) to any organisation route that declares no role, so a forgotten role fails closed.
  - Admins manage members; only an owner may make, change or remove an owner. An organisation always keeps at least one owner: the check locks the owner rows, so two owners cannot remove each other at once (409 `last_owner`).
  - Anyone signed in may create an organisation (`POST /api/orgs`) and becomes its owner. Members with their emails are for editors and up, not client reviewers.
  - Core throws `DomainError` (not found, forbidden, conflict, invalid); the API maps it to 404, 403, 409 or 400 with a `code`. Request bodies are checked with zod schemas from `packages/core`.
- Invitations by email, in place since P0-16:
  - An admin invites an address with a role (`POST /api/orgs/:orgId/invitations`), under the same rule as role changes: only an owner invites an owner. A current member cannot be invited (409 `already_member`), and inviting an address again revokes its earlier invitation. Admins list and revoke open invitations.
  - The link is `<APP_URL>/invite/<token>`, with 32 random bytes as the token. Only its SHA-256 hash is stored. It works for 7 days, once.
  - The invitee opens the link, signs in or signs up (the sign-in pages bring them back to it, and only to a path on this site), sees the organisation and the role, and accepts. Only the account whose email is the invited address can accept (403 `wrong_account`). Previewing and accepting are user scoped and are system paths: they find the invitation by the token's hash, outside row-level security, and accepting creates the membership in the same transaction that claims the invitation.
  - The email is plain text in the organisation's language. No email provider is chosen yet: the API's `Mailer` is `LogMailer`, which writes each email to the log in development and, in production, logs only that it was not sent. A provider needs a decision record, then a `Mailer` that uses it. The invite answer also carries the link, so an admin can pass it on by hand.
  - In Supabase, the Redirect URLs must allow paths on the site (for example `http://localhost:5173/**`), so magic links and Google return to the invitation.
- Client reviewer links: signed, scoped to one cycle, expiring, revocable.
- Audit log for sign-ins, role changes, channel connections, approvals and publishes. In place since P0-17 for sign-ins and organisation membership:
  - The `audit` module in `packages/core` writes to `audit_events` with `recordAudit`, inside the transaction that makes the change, so a change and its record commit or fail together, and a refused change records nothing. Actions are a fixed list (`AUDIT_ACTIONS`): `auth.signed_in`, `organization.created`, `organization.updated`, `member.joined`, `member.role_changed`, `member.removed`, `invitation.created`, `invitation.revoked`, then the `brand.*`, `fact.*` and `audience.*` actions. Each event names the actor, the target and the facts (such as the role before and after), never a token.
  - A sign-in is the first request of a Supabase session (the token's `session_id`), recorded once with the method from `amr` and no organisation, by the API's authenticator. A lock on the session id stops two first requests from recording it twice, and each API process remembers the sessions it has recorded.
  - Admins and owners read their organisation's log at `GET /api/orgs/:orgId/audit-events`, newest first, with `limit` (1 to 200) and `before` for the next page. Sign-ins have no organisation, so no one reads them through the API yet.
- Personal data kept to a minimum; data processing agreement for agencies; data deletion on request. Jordan's Personal Data Protection Law (2023) and Egypt's (151 of 2020) apply, plus GDPR for any EU customers.
- Secrets in the host's secret store, never in the repo.

## 10. Hosting (staging decided in ADR 14; production proposed)

| Part | Where | Why |
|---|---|---|
| Postgres, auth, storage | Supabase, Frankfurt region | Same as Jiwar; one managed service for three needs; close to Amman and Cairo |
| API and worker | Containers on a managed platform in Frankfurt (Fly.io or Azure Container Apps) | Long-running worker and headless Chromium need real containers, not serverless functions |
| Web | Static hosting on a CDN (Cloudflare Pages or Vercel) | It is a static bundle |
| Infra as code | Terraform | As in Rahmeh |

Environments: local (Docker for Postgres and Supabase), preview per pull request, staging, production.

Staging, in place since P0-19 (ADR 14, runbook in `docs/STAGING.md`): a free Supabase project in Frankfurt and a Cloudflare Pages project, both from Terraform in `infra/terraform/staging`, and the API and worker on Fly.io in Frankfurt from the root `Dockerfile` and `infra/fly/*.toml`. The web app calls the API on its own domain (`VITE_API_URL`), and the API allows browser calls only from `APP_URL` and, on staging, from pull request previews on `APP_PREVIEW_HOST`. `npm run db:check` confirms that the database's connecting role can bypass row-level security for the system paths, switch to `amplify_app` and create the queue's schema; CI runs it, and so does the runbook before the first deploy. Since P0-20, a merge to main that passes CI is migrated and deployed to staging by `.github/workflows/deploy-staging.yml`, which then waits until `/api/health` reports the merged commit; every pull request from this repository gets a web preview at `pr-<number>` on the Pages project, talking to the staging API.

## 11. Quality

- Unit and integration tests with Vitest; API tests with Supertest against a real Postgres.
- Tenant isolation tests: every endpoint called as a user of another organisation must return 404. The harness in `apps/api/test/isolation` (P0-13) finds every route from the controllers' metadata, so a new endpoint is covered without a new test. Each route has one scope: organisation (the default; the path carries `:orgId`), `@UserScoped()` or `@Public()`. For each organisation route it checks that a request without sign-in gets 401, that another organisation's user gets 404 both on the victim's path and with their own `:orgId` and the victim's resource ids, and that a real member does not get 404. A route without `:orgId` and without a scope fails, so does an organisation route without `@RequireRole()` (P0-15), and so does a path parameter the harness has no fixture for. The harness sends an empty body, so a route must look up the ids in its path before it checks the body. The harness is itself tested against a deliberately leaky endpoint.
- In the API, `TenancyGuard` runs before every route: it signs the caller in through the `Authenticator` (until P0-14 nobody can sign in, so every non-public route answers 401) and answers 404 when the caller is not a member of the organisation in the path. Handlers take the tenant with `@Tenant()` and query only through `withTenant`.
- Module boundary test (section 3).
- Playwright end to end tests for the cycle, approvals and calendar, in Arabic and English.
- **Agent evals** in `packages/agents/evals`: golden brand kits and expected properties (no invented numbers, dialect correct, segment isolation, schema valid). Run on every prompt change and before any model change.
- CI on GitHub Actions: typecheck, lint, test, build, evals (on agent changes), deploy previews.

## 12. Observability and cost control

- Structured logs, errors to Sentry, traces with OpenTelemetry (ADR 15, in place since P0-21). The API and the worker write JSON lines in production through `JsonLogger` from `@amplify/shared/server`. Every request has an id: the caller's safe `X-Request-Id` or a new one, sent back in the header and in every error answer, on each log line, and as the `request_id` tag on the Sentry event; jobs carry their job id the same way. Sentry starts only when `SENTRY_DSN` is set, from `dist/instrument.js` loaded with `node --import`, and its OpenTelemetry tracing is off unless `SENTRY_TRACES_SAMPLE_RATE` is set. The web app keeps the request id of a failed call (`ApiError.requestId`) and shows it as a reference when it cannot explain the error.
- Cost ledger: every agent run records tokens and dollar cost; dashboards per org, per cycle and per step.
- Hard limits per plan, checked before a cycle starts and before each paid step.
