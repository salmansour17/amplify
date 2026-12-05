# Amplify: roadmap, features and tasks

Status: **proposed**, updated 2026-12-05 to follow the founder's feature priorities (P0, P1, P2 in [PRD.md](PRD.md) section 5). Sizes: **S** up to a day, **M** two to three days, **L** four to five days. Each phase ends in something a person can use; each task ends in merged, tested code.

## Overview

| Phase | Name | Priority | Ends with |
|---|---|---|---|
| 0 | Foundations | P0 | Sign in, create an org and a brand, see the Today screen in Arabic or English, on staging |
| 1 | Brand brain and strategist | P0 | Onboard a business from its website, review its brand brain, get a monthly marketing plan |
| 2 | Content studio | P0 | Run a weekly cycle from the plan: research, ideas, critic, approve, drafts, critic, approve; edit drafts with rendered slides |
| 3 | Calendar, approvals and publishing | P0 | Plan the week, send a client a review link, publish to Instagram, Facebook and LinkedIn (assisted until reviews land) |
| 4 | The co-founder layer | P0 | Today home screen, daily WhatsApp recap, co-founder chat |
| 5 | Commercial launch | P0 | Plans, payments, limits, marketing site, legal pages. **P0 is complete here.** |
| 6 | Growth features | P1 | Analytics, lead generation, email marketing, competitor intelligence |
| 7 | Autonomy | P2 | Proactive opportunities, ads within budgets, the multi-agent department |

**Long-lead items to start in week one** (outside the code): trademark search for the name; a company entity in a country Stripe supports (ADR 9); privacy policy and terms (every platform review needs them); Meta business verification, then Instagram and Facebook app review and WhatsApp Business number and templates; LinkedIn Community Management API request; TikTok developer app and audit; Anthropic API organisation with spend limits; 10 customer interviews (5 agencies, 5 owner-operators) on plans and prices.

---

## Phase 0: Foundations

| ID | Task | Size | Done when |
|---|---|---|---|
| P0-01 | Monorepo skeleton: npm workspaces, `apps/web`, `apps/api`, `apps/worker`, `packages/*`, strict tsconfig, ESLint, Prettier | M | `typecheck`, `lint`, `test`, `build` pass on an empty project |
| P0-02 | CI on GitHub Actions for every pull request | S | A failing test blocks merge |
| P0-03 | Module boundary test | S | A forbidden import fails CI |
| P0-04 | Pull request template referencing task IDs | S | Merged |
| P0-05 | Design tokens from `docs/brand/BRAND.md` (light-led Pomegranate, light and dark), type scale, radius, spacing; Tailwind preset in `packages/ui` | M | Exported as CSS variables and a preset |
| P0-06 | Fonts and RTL: Alexandria, Inter, IBM Plex Sans Arabic; logical CSS only | S | Pages flip cleanly between LTR and RTL |
| P0-07 | Core components on Radix in the Soft studio style: Button, Input, Select, Dialog, Popover, Tabs, Toast, Badge, Avatar, Tooltip, EmptyState, ErrorState | L | Each has a demo page and keyboard support |
| P0-08 | App shell: sidebar with brand switcher, top bar, co-founder chat line, responsive | M | Works from 1280px to a phone |
| P0-09 | Logo assets from `docs/brand/logo/` (Partners mark): favicons, PWA icons, social preview | S | In `apps/web/public` |
| P0-10 | Prisma schema for identity, brands, audit; first migration | M | Migrates on a clean database |
| P0-11 | Row-level security policies; tenant set per request transaction | M | A query without a tenant returns nothing |
| P0-12 | Seed: one agency with three brands, one business (Balesh prototype data as the first brand) | S | `npm run setup` gives a usable demo |
| P0-13 | Tenant isolation test harness | M | Any endpoint called as a foreign org returns 404 |
| P0-14 | Supabase Auth: sign up, sign in, magic link, Google; JWT guard | M | Protected routes reject bad tokens |
| P0-15 | Organisations, memberships, roles, role guards | M | Every route declares a role or the test fails |
| P0-16 | Invitations by email | M | Invite, accept, join with the right role |
| P0-17 | Audit log module | S | Sign-ins and role changes recorded |
| P0-18 | Job queue (pg-boss) in API and worker | S | A job from the API runs in the worker |
| P0-19 | Terraform for staging | L | Staging builds from nothing |
| P0-20 | Deploy previews per pull request, staging on merge | M | A merge is live on staging |
| P0-21 | Logs, Sentry, OpenTelemetry | S | Errors carry the request id |
| P0-22 | `autonomy` module, levels 1 and 2, and the organisation pause switch | S | Every outgoing action calls it |

## Phase 1: Brand brain and strategist (P0)

| ID | Task | Size | Done when |
|---|---|---|---|
| P1-01 | Brands CRUD and brand switcher | S | Agency user moves between brands |
| P1-02 | Facts ledger: claim, value, source, verified by, expiry | M | Facts expire and resurface as questions |
| P1-03 | Audiences: language, dialect, register, platforms, tone notes, example posts | M | Cannot save without language and dialect |
| P1-04 | Voice guide, guardrails, banned words, visual identity, competitors list | M | Shown to every agent |
| P1-05 | Claude client wrapper in `packages/agents`: model config per step, streaming, retries, refusal fallback, prompt caching, cost record | M | Every call returns output plus a usage record |
| P1-06 | Onboarding crawl: website and public social profiles to a brand brain draft, every fact with its source | L | A draft brain from a URL in under 3 minutes |
| P1-07 | Onboarding interview: the co-founder asks only what the crawl could not answer | M | Answers land in the facts ledger |
| P1-08 | Brand brain review screen with completeness score | M | Owner confirms or edits each section |
| P1-09 | Strategist agent: monthly plan (goals, KPIs, pillars per audience, channel mix, cadence, key dates) with cited research | L | Plan passes guardrails; dates have sources |
| P1-10 | Strategy screen: plan view, edit, approve; monthly review placeholder until analytics exists | M | An approved plan feeds the next cycle |
| P1-11 | Learned preferences: approvals and edits write back to the brain | M | A repeated edit becomes a stored preference |

## Phase 2: Content studio (P0)

| ID | Task | Size | Done when |
|---|---|---|---|
| P2-01 | Output schemas (Zod): research brief, ideas, critic review, each draft format | M | Shared with web and API |
| P2-02 | Research agent with web search and evidence records | L | Every item has a source or `ai_inference` |
| P2-03 | Ideation agent working from the monthly plan | M | One audience per idea, linked to evidence and a pillar |
| P2-04 | Critic agent with rubric | M | Scores, flags, recommended top N |
| P2-05 | Production agent per format: carousel, reel or TikTok, static, LinkedIn, email | L | Valid drafts with captions per language and data requests |
| P2-06 | Guardrail engine: numbers, names, evidence, audience isolation, dialect, brand rules, platform limits | L | Each rule has passing and failing tests |
| P2-07 | Eval suite with golden brands (Balesh first) and a CI job on prompt changes | L | Pull requests show the score change |
| P2-08 | Cycle state machine, agent run records, cost ledger, retry from last good step | M | Killing the worker mid-step loses nothing |
| P2-09 | Live progress over server-sent events | M | The cycle page updates while agents work |
| P2-10 | Cycle screens: new cycle, research brief, ideas board (gate 1), drafts review (gate 2) | L | Both gates work end to end |
| P2-11 | Disclosure log view and PDF export (Briefing paper style) | M | Matches agent runs and decisions exactly |
| P2-12 | Data requests inbox: answer once, saved to the facts ledger | M | Answers fill the placeholders |
| P2-13 | Draft editor with version history and AI rewrite on a selection | L | Rewrites pass guardrails before they are offered |
| P2-14 | Slide templates, live preview, PNG rendering in the worker | L | Carousels download as images in both scripts |

## Phase 3: Calendar, approvals and publishing (P0)

| ID | Task | Size | Done when |
|---|---|---|---|
| P3-01 | Calendar: week and month, drag to reschedule, filters | L | Matches the prototype calendar with real data |
| P3-02 | Approvals inbox, statuses, comments and mentions | M | Every status visible everywhere |
| P3-03 | Client review links: signed, scoped, expiring | M | A client approves without an account |
| P3-04 | Assisted publishing: reminder, copy, download, mark as posted | M | Works for every platform |
| P3-05 | Channel connections: OAuth for Meta and LinkedIn, encrypted tokens, refresh job | L | Accounts stay connected |
| P3-06 | Publish adapters: Instagram (image, carousel, reel), Facebook page, LinkedIn page | L | Scheduled posts appear on time |
| P3-07 | Publish job with retries, idempotency, failure alerts | M | A post never publishes twice |
| P3-08 | Basic insights fetch per post (reach, engagement) for the recap | M | Stored daily |
| P3-09 | TikTok adapter once the audit passes | L | Otherwise stays assisted |
| P3-10 | End to end tests for cycle to publish, in both languages | M | Run in CI |

## Phase 4: The co-founder layer (P0)

| ID | Task | Size | Done when |
|---|---|---|---|
| P4-01 | Today home screen: recap, decisions waiting, today's posts, one opportunity | M | First screen after sign-in |
| P4-02 | Co-founder chat: answers about the brand, plan, cycles and results, with links to the pages it cites | L | Answers use only the organisation's data and cited research |
| P4-03 | `briefings` module: daily summary built from events and metrics, figures inserted from data | M | Unit tests prove no figure comes from the model |
| P4-04 | WhatsApp channel: Cloud API sender, templates in Arabic and English, phone opt-in and verification, inbound webhook ("stop", questions) | L | A test number gets the recap at its chosen local time |
| P4-05 | Recap settings: morning or evening, time, language, WhatsApp or email | S | Changes apply from the next day |
| P4-06 | Email fallback for the recap | S | Sent when WhatsApp fails or is off |
| P4-07 | Notifications: in-app and email for approvals and failures | M | Rare, grouped, never duplicated with the recap |

## Phase 5: Commercial launch (P0)

| ID | Task | Size | Done when |
|---|---|---|---|
| P5-01 | Stripe Billing behind the `billing` interface: plans, Checkout, customer portal, Stripe Tax, webhooks | L | Subscribe, upgrade, cancel, invoices |
| P5-02 | Usage metering and plan limits (cycles, messages, renders) | M | Over-limit actions are blocked with an upgrade path |
| P5-03 | Free trial and first-run flow | M | Signup to first approved idea in under 15 minutes |
| P5-04 | Marketing site, bilingual, "your marketing co-founder" | L | Live on the product domain |
| P5-05 | Terms, privacy policy, data processing agreement, AI disclosure statement | M | Linked from app and site |
| P5-06 | Account deletion and data export | M | Self-serve, audited |
| P5-07 | Internal admin console with audited impersonation | M | Support can see a customer's state safely |
| P5-08 | Security review and load test | M | Findings fixed or accepted in writing |

## Phase 6: Growth features (P1)

| Feature | First tasks |
|---|---|
| Performance analytics | Full insights per post, audience, pillar; analytics page; monthly client report (Briefing paper PDF); best posting times from own data; strategist monthly review uses results |
| Lead generation | Bio-link landing pages and forms; Instagram DM and WhatsApp keyword capture; lead inbox and pipeline; lead source per post; leads in the recap |
| Email marketing | Sending domain setup and authentication; lists with consent; campaigns and sequences drafted in the brand voice; unsubscribe, bounce handling; results in analytics |
| Competitor intelligence | Track named competitors' public content; weekly digest; feed into research and the strategist |

## Phase 7: Autonomy (P2)

| Feature | First tasks |
|---|---|
| Proactive opportunity detection | Scheduled scans (trends, dates, competitors, own results); opportunities as ready-to-approve ideas in Today and the recap |
| Autonomous ad management | Meta Marketing API access; ads drafted from top posts; budgets and rules; autonomy level 3 with hard caps; spend ledger |
| Multi-agent marketing department | Named specialist agents on schedules with per-agent autonomy; department view of who is doing what |
