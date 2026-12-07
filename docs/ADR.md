# Architecture decision record

Decisions are added when they are made, not reconstructed later. Each entry says what forced the decision, what was chosen, what was rejected and why, and what it costs later. Status **Proposed** means the founder has not yet confirmed it; **Decided** means they have.

## 1. A modular monolith, not microservices

Date: 2026-12-04 · Status: Decided by the founder on 2026-12-05

Context: One small team, no customers yet, and a domain whose parts (brands, cycles, content, approvals) change together while the product is found. The product still has to be built so parts can be split later.

Decision: One TypeScript codebase with domain modules in `packages/core`, deployed as two processes (API and worker) against one Postgres database. Module boundaries are enforced by a test that fails on forbidden imports.

Rejected: **Microservices from day one** (Rahmeh's assignment 2 shape) because every feature would cross a network boundary and a deploy pipeline per service, for a team of one or two. **A single process** because cycles and scheduled publishing would block API requests.

Consequences: Simple deploys and refactors now. Splitting a module out later means replacing in-process calls with HTTP, which the boundary rules make mechanical.

## 2. TypeScript end to end, NestJS, React, Prisma

Date: 2026-12-04 · Status: Decided by the founder on 2026-12-05

Context: The web app, API, worker and shared schemas must agree on types, and the team already ships this stack (Jiwar).

Decision: npm workspaces monorepo; NestJS for API and worker; React with Vite, TanStack Router and Query, Tailwind and Radix for the web; Prisma for the database; Zod schemas shared between web, API and agent outputs.

Rejected: **Next.js** for the app, because the product is an authenticated single-page app with a separate API and worker; server rendering adds little and splits logic between two servers. **Python for the agents**, because a second language doubles tooling and the Anthropic TypeScript SDK covers everything needed.

Consequences: One language and one test runner. Next.js or Astro may still be used for the public marketing site, which is a separate app.

## 3. Postgres as database and job queue

Date: 2026-12-04 · Status: Decided by the founder on 2026-12-05

Context: Cycles are long, multi-step and pause for humans; posts must publish at exact times; nothing may be lost or run twice.

Decision: Postgres (Supabase) for all data, and pg-boss (a Postgres-backed queue) for jobs, delayed jobs and cron. The cycle state machine lives in tables; a state change and its next job are written in one transaction.

Rejected: **Temporal**, excellent but a cluster to run or pay for, sized for problems we do not have yet. **Inngest or Trigger.dev**, good, but put the core loop on a third-party runtime. **BullMQ**, adds Redis as a second stateful service.

Consequences: One stateful service to back up and secure. If job volume outgrows Postgres, the queue sits behind an interface and can move to a dedicated system.

## 4. Multi-tenancy in one schema with row-level security

Date: 2026-12-04 · Status: Decided by the founder on 2026-12-05

Context: Agencies hold many client brands; a leak between customers would end the business.

Decision: Shared tables with `org_id` on every tenant-owned row. The API sets the organisation per request; Postgres row-level security policies enforce it as a second wall. Tests call every endpoint as another organisation's user and expect 404.

Rejected: **A database per tenant**, strong isolation but heavy migrations and cost at hundreds of small customers. **App-level checks only**, one missed `where` clause away from a leak.

Consequences: Every query runs inside a transaction that sets the tenant. Enterprise customers who need their own database can get one later through the same schema.

## 5. The cycle is a code-driven workflow on the Claude Messages API

Date: 2026-12-04 · Status: Decided by the founder on 2026-12-05

Context: The prototype's agents run in a fixed order with two human gates, and every step must be costed, versioned and auditable.

Decision: Each agent is one or a few Messages API calls with structured outputs, orchestrated by the cycle state machine. Research uses the web search server tool for cited, dated sources. Default model `claude-opus-5-5` with adaptive thinking, set per step in one config file. Prompt caching on the brand kit; Message Batches for steps no one is waiting for; server-side refusal fallback enabled and logged.

Rejected: **Claude Managed Agents** and other autonomous agent loops, because the order of steps is known in advance and the product's value is control and auditability; an open loop would make cost and output shape less predictable. **Multiple model providers** at the start, because evals and guardrails would have to be built twice.

Consequences: Predictable cost per cycle and a disclosure log for free. If a step later needs open-ended tool use (for example, deep competitor research), that one step can become an agent without changing the others.

## 6. Deterministic guardrails sit between the model and the user

Date: 2026-12-04 · Status: Decided by the founder on 2026-12-05

Context: The promise "no invented facts" cannot rest on a prompt alone.

Decision: A guardrail engine in code runs on every agent output: numbers and names must trace to the facts ledger, research must carry sources, one segment per item, dialect and brand rules, platform limits. Failures become data requests or repair calls.

Rejected: Prompt-only instructions, which the prototype showed are necessary but not sufficient.

Consequences: Some valid drafts will be flagged; the UI must make resolving a flag one click.

## 7. Platform publishing behind adapters, assisted publishing first

Date: 2026-12-04 · Status: Decided by the founder on 2026-12-05

Context: Meta, LinkedIn and TikTok each gate their publishing APIs behind reviews that take weeks and can be refused.

Decision: One adapter interface per platform. Every platform starts in assisted mode (reminder, copy, download, mark as posted) and moves to direct publishing when its review is granted. Reviews are started in phase 0.

Consequences: The product is sellable before any review lands. The calendar and approval flows do not depend on direct publishing.

## 8. Slides rendered with headless Chromium

Date: 2026-12-04 · Status: Decided by the founder on 2026-12-05

Context: Carousels need on-brand images in Arabic and English.

Decision: Brand templates in HTML and CSS, rendered to PNG by Playwright's Chromium in the worker.

Rejected: **Satori and similar SVG renderers**, fast but weak on Arabic shaping and right-to-left layout.

Consequences: The worker image is larger and rendering costs CPU; renders are cached by content hash.

## 9. Billing through Stripe

Date: 2026-12-04, decided 2026-12-05 · Status: Decided by the founder

Context: Amplify sells monthly subscriptions with usage limits to agencies and businesses, first in Jordan and Egypt. The company's legal home decides which payment providers can pay it out.

Decision: **Stripe**: Stripe Billing for plans, trials, upgrades and invoices, Stripe Checkout and the customer portal for payment details, Stripe Tax to calculate tax, and webhooks into the `billing` module. Stripe sits behind the `billing` interface in `packages/integrations`, so no other module talks to Stripe directly.

Rejected: **Paddle or Lemon Squeezy** as merchant of record, the earlier proposal; the founder chose Stripe. **A regional gateway** (PayTabs, Paymob) at launch.

Consequences:
- Stripe does not onboard companies registered in Jordan or Egypt, so the company needs an entity in a country Stripe supports (for example the UAE, or a US company through Stripe Atlas) before task P5-01. This is a long-lead item.
- Stripe is not a merchant of record: the company itself registers for, collects and files VAT or sales tax where it is required. Stripe Tax calculates it but does not file it everywhere.
- Customers in Jordan and Egypt pay by international card. If local payment methods turn out to matter, a regional gateway can be added behind the same `billing` interface.

## 10. Brand: Partners mark, light-led Pomegranate palette, Soft studio UI

Date: 2026-12-05 · Status: Decided by the founder

Context: Round 1 (2026-12-04) showed three directions; the founder chose direction B's colours and rejected all three logos. Round 2 (2026-12-05) showed six marks and three UI styles.

Decision: The **Partners** mark (two overlapping circles, pomegranate and teal, ink overlap); the founder preferred it over the recommended "Lean-in A". The palette's roles are **flipped** from the round 2 proposal at the founder's request: white, warm grey and blush cover most of every screen, and pomegranate `#b3183a` and teal `#1f8a84` are accents only. The **Soft studio** UI style. Because the brand is red, errors never rely on red alone.

Rejected: Directions A (Indigo and Saffron) and C (Cobalt and Sun); the five other round 2 marks; the Briefing paper and Bold blocks styles for the app (Briefing paper is kept for reports and PDFs).

Consequences: Tokens and rules in [`brand/BRAND.md`](brand/BRAND.md) are the source for `packages/ui` (task P0-05).

## 11. Positioned as "your marketing co-founder"

Date: 2026-12-05 · Status: Decided by the founder

Context: The product was described as an AI marketing team. The founder wants it presented as a partner, not a tool.

Decision: Tagline "Your marketing co-founder" (Arabic: شريكك المؤسّس في التسويق). The product behaves like one: it owns a strategy, does the work, checks in daily on WhatsApp and raises opportunities, and it asks before acting publicly or spending money.

Consequences: The strategist, the daily recap and the "Today" home screen become P0, because without them the positioning is not true. The co-founder chat is always one line away in the UI.

## 12. Daily recap through the WhatsApp Business Platform

Date: 2026-12-05 · Status: Decided by the founder

Context: The founder wants a WhatsApp message every morning (or evening) that recaps the previous day.

Decision: Meta's WhatsApp Business Platform Cloud API, sent directly from the worker, from a dedicated Amplify business number. The recap is a pre-approved template with variables; figures are inserted from stored data, never generated. Buttons open signed links; approvals are never made blind from a chat. Email is the fallback channel.

Rejected: **Unofficial WhatsApp automation** (libraries that drive WhatsApp Web), which breaks WhatsApp's terms and gets numbers banned. **A messaging reseller (Twilio, 360dialog)** at the start, because it adds a margin and a second dashboard; it stays an option if template management becomes painful.

Consequences: Needs Meta business verification (shared with the Instagram review), template approval and opt-in per phone number. Meta charges per template message, so the recap's cost is part of every plan.

## 13. Autonomy is opt-in and levelled

Date: 2026-12-05 · Status: Decided by the founder

Context: The P2 features (autonomous ads, a multi-agent department) push towards acting without asking, while the product's trust rests on approval.

Decision: Three autonomy levels per feature (suggest, act with approval, act within rules). Everything starts at level 1 or 2. Level 3 is opt-in per feature, with hard limits (budget caps, allowed actions) checked in code by the `autonomy` module, and a single pause switch. Every autonomous action is in the disclosure log.

Consequences: ADR 5 still holds for P0: cycles are workflows driven by code. In P2 the "department" is the same agents given scheduled triggers and level 3 permissions, not a free-roaming agent loop, unless evals show a step needs open-ended tool use.

## 14. Free hosting for staging: Fly.io, Supabase and Cloudflare Pages

Date: 2026-12-07 · Status: Decided by the founder on 2026-12-07 (Cloudflare Pages chosen by the founder; the container host left to the AI's recommendation for a demo and MVP)

Context: Staging must build from nothing (P0-19), with infrastructure as code (section 10 of the architecture), and should cost nothing while Amplify is a demo and MVP. The API and the worker need real containers: the worker runs all the time and pulls jobs from Postgres.

Decision: **Supabase** (free plan, Frankfurt) for Postgres and sign-in, and **Cloudflare Pages** (free, commercial use allowed) for the web app, both created by Terraform in `infra/terraform/staging`. The **API and worker on Fly.io's Free plan** in Frankfurt (`fra`), one small machine each, from one Dockerfile and `infra/fly/*.toml`. The API sleeps when idle; the worker does not. `docs/STAGING.md` is the runbook.

Rejected: **Azure Container Apps**, fully Terraform but not free: the always-on worker uses more than the monthly free grant. **Vercel** for the web app, whose free plan is for non-commercial use. **Fly.io through Terraform**, because Fly.io's Terraform provider is archived; its own config files and `flyctl` are the supported way.

Consequences: Terraform covers Supabase and Cloudflare; Fly.io is set up by commands in the runbook, so "from nothing" is Terraform plus those commands until P0-20 automates the deploy. Fly.io's free allowance is $5 of usage a month with a card on file, and the bill starts if it is exceeded. A free Supabase project pauses after a week without activity. The Terraform state holds the database password and stays out of the repo, on the machine that applies it, until a remote backend is chosen. Production hosting is a separate decision.

## 15. Logs, errors and traces: JSON lines, Sentry, and Sentry's OpenTelemetry

Date: 2026-12-07 · Status: Accepted by the founder on 2026-12-07; proposed by the AI during the founder's overnight run (Sentry and OpenTelemetry were pre-approved as packages)

Context: P0-21 asks for logs, Sentry and OpenTelemetry, done when errors carry the request id. The architecture (section 12) names pino for logs. Staging runs on free plans (ADR 14), and there is no trace store yet.

Decision: **Logs** are one JSON object per line on stdout from a small logger in `@amplify/shared/server`, which Nest uses in production, with the request id or the job id on every line. No pino: Nest's logger interface plus a few lines covers it, without a package that was not approved. **Errors** go to **Sentry** through `@sentry/node`, only when `SENTRY_DSN` is set, without IP addresses, cookies or sign-in headers. **Traces** use the OpenTelemetry tracing that Sentry's Node SDK is built on, loaded before the app with `node --import`, and off unless `SENTRY_TRACES_SAMPLE_RATE` is set. Every request gets an id (the caller's safe `X-Request-Id`, or a new one) that goes back in the response header and the error answer, the log line and the Sentry event's `request_id` tag.

Rejected: **pino**, not on the approved list and not needed yet. **A separate OpenTelemetry SDK with an OTLP exporter**, which would compete with Sentry's own OpenTelemetry setup and needs a trace store that does not exist; it can be added when one is chosen.

Consequences: one id finds a failed call in the answer, the logs and Sentry. A Sentry account and its DSN are the founder's to create; until then errors are only in the logs. If a trace store is chosen later, Sentry's OpenTelemetry setup can send to it, or be replaced. Error events have invitation tokens removed from their addresses; before traces are turned on, span addresses need the same treatment.

## 16. One Claude client: streaming, server-side fallback, cached prefix, a usage record per call

Date: 2026-12-07 · Status: Accepted by the founder on 2026-12-07; proposed by the AI during the founder's overnight run (`@anthropic-ai/sdk` was pre-approved)

Context: P1-05 asks for a Claude client wrapper in `packages/agents` with model config per step, streaming, retries, refusal fallback, prompt caching and a cost record, done when every call returns output plus a usage record. CLAUDE.md keeps model ids in one file.

Decision: every agent calls Claude through `ClaudeClient.run` in `packages/agents`, on the official SDK (`@anthropic-ai/sdk`), beta messages endpoint. **Config:** `packages/agents/src/models.ts` holds every model id, the effort and token ceiling per step, the fallback setting, the retry count and the list prices; a repository test fails if a model id appears anywhere else. Every step starts on `claude-opus-5-5` with adaptive thinking. **Streaming** for every call, read with `finalMessage()`, so long answers never hit a request timeout. **Retries** by the SDK (3, with backoff, for rate limits, overload and connection errors). **Refusals:** server-side fallback with `fallbacks: "default"`, so the API re-runs a declined request on the model it chooses for that refusal's category; a refusal that remains is returned as `refused`, never as output. **Caching:** the brand context and the agent's instructions are two cached system blocks, in that order, so every agent of a cycle reuses the brand prefix. **Structured output:** an agent can give a zod schema; the answer is constrained to it and checked again. **Usage record:** model asked for and model that answered, tokens (input, output, cache reads and writes, summed over every model that ran), cost from list prices, latency, stop reason, refusal category, request id and status, also when the call fails.

Rejected: **calling the HTTP API directly**, which would rebuild what the SDK does (retries, streaming, types). **A fallback model list in the config**, which needs upkeep as models change; "default" lets the API route by category. **Message Batches for now**: no step runs unattended yet; the overnight research refresh can move to batches later.

Consequences: an agent step is a prompt, a schema and one `run` call, and every run can be written as an `agent_run` row. Cost is an estimate from list prices, not an invoice. Fallback runs on another model, which can be billed at its own rates; the usage record shows when it happened. Changing a model, an effort level or a prompt still needs an eval run; no eval suite exists yet.

## 17. Demo sign-in for local demos

Date: 2026-12-07 · Status: Accepted by the founder on 2026-12-07; proposed by the AI for the demo batch (the founder asked for it to be built "for a demo not a full ship")

Context: sign-in needs a Supabase project, and none is set up for local runs, so the seeded demo users cannot sign in and nobody can show the app. A demo needs to open on the seeded agency in one click.

Decision: a demo sign-in that only exists outside production. **API:** when `DEMO_SIGN_IN` is `true`, `NODE_ENV` is not `production` and `SUPABASE_URL` is empty, a `DemoAuthenticator` takes the place of Supabase: a bearer token `demo:<email>` signs in the user with that email only if it ends in the reserved `.example` domain and the user is already in the database (the seed). It creates no users. In every other case the Supabase authenticator or no sign-in applies, as before. **Web:** when `VITE_DEMO_SIGN_IN` is `true` and no Supabase URL is set, the sign-in page offers one button per seeded demo user (agency owner, agency editor, client reviewer, business owner); the session is kept in the browser. Roles, row-level security and the tenant checks are unchanged: a demo user sees exactly what that member would see.

Rejected: **a demo Supabase project**, which needs keys and an account for every person running the demo. **A shared secret password**, which is a credential to manage for no gain on a local machine.

Consequences: anyone who can reach an API started with `DEMO_SIGN_IN=true` can act as the seeded users, so it must never be set on staging or production; both conditions in code (not production, no Supabase) stop it there even if it is set by mistake. Only `.example` users exist in the seed, so real accounts cannot be reached this way.

## 18. Prepared demo output when no Claude key is set

Date: 2026-12-07 · Status: Accepted by the founder on 2026-12-07; proposed by the AI for the demo batch (the founder asked for it to be built "for a demo not a full ship")

Context: the agents call Claude through `ClaudeClient` (ADR 16), but no Claude key is set yet, and a demo has to run on any laptop without a key, without cost and without waiting on a model. The rule stands that agents never invent numbers, names, quotes or testimonials.

Decision: each agent step has two writers behind one interface: the Claude call, and a **prepared demo writer** that builds its output by code from the brand context alone. The API picks Claude when `ANTHROPIC_API_KEY` is set, and the demo writer otherwise, and logs which. The demo output takes nothing from outside the brand brain except a short fixed list of key dates, each with a public source. Both outputs go through the same schema and guardrail checks, are stored with their `source` (`claude` or `demo`), and the screens label demo output as such. The first is the strategist (P1-09).

Rejected: **recorded Claude answers replayed from files**, which would show text about other brands; **calling Claude in the demo only**, which needs a key and money for every run.

Consequences: the demo works offline and costs nothing, and the same screens show real output once a key is set. Demo output is plainer than Claude's and is labelled. The strategist prompt (`strategist@1`) has had no eval run, since no eval suite exists yet (P2-07); it must have one before it is used for a customer.

Addendum, 2026-12-07 (proposed by the AI for the founder to confirm, for the live demo the founder chose: "Real Claude, safe fallback"): with a key set, a live call that errors, is refused, gives output that does not fit the schema, skips an idea or takes longer than `AGENT_DEADLINE_MS` (150 seconds by default) is replaced by the prepared demo output for that step, stored and labelled as `demo`. A cycle's ideas and reviews fall back together, so a cycle marked `claude` holds only Claude's ideas and reviews. Each live call writes one log line with its tokens, cost and time until agent run records exist (P2-08). A check run on the demo café passed with no guardrail findings after one prompt change (`ideation@2`, `critic@2`, `production@2`: copy figures exactly as the facts give them, and do not number slides); it is a single run, not the eval suite.
