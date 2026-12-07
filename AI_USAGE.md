# AI usage log

Every step where AI did work on Amplify: the task as it was given, what the AI did, and the founder's decision. The task is quoted in the founder's own words. A decision is only recorded once the founder has given it; until then it says **Pending**.

Decision values: **Approved** (used as delivered), **Edited** (used with the founder's changes), **Declined** (not used), **Pending** (waiting).

AI used: Claude (Anthropic), through Claude Code.

## Summary

| # | Date | Step | Decision |
|---|---|---|---|
| 1 | 2026-11-15 | Prototype: research, ideas and critic for Balesh | Edited |
| 2 | 2026-11-15 | Prototype: drafts, second critic round, content calendar | Approved |
| 3 | 2026-12-04 | Product foundations: brand round 1, PRD, architecture, decisions, roadmap | Edited |
| 4 | 2026-12-05 | Brand round 2, co-founder positioning, feature priorities, WhatsApp recap | Edited |
| 5 | 2026-12-05 | Brand sign-off and this log | Approved |
| 6 | 2026-12-05 | First commit and push to GitHub | Approved |
| 7 | 2026-12-05 | Decision records approved, Stripe for billing, P0-01 monorepo skeleton | Approved |
| 8 | 2026-12-05 | P0-02 CI on GitHub Actions | Approved |
| 9 | 2026-12-05 | P0-03 module boundary test | Approved |
| 10 | 2026-12-05 | P0-04 pull request template | Approved |
| 11 | 2026-12-05 | P0-05 design tokens and Tailwind theme | Approved |
| 12 | 2026-12-05 | P0-06 fonts and right-to-left support | Approved |
| 13 | 2026-12-05 | P0-07 core components and demo page | Approved |
| 14 | 2026-12-05 | P0-08 app shell | Approved |
| 15 | 2026-12-06 | P0-09 logo assets | Approved |
| 16 | 2026-12-06 | P0-10 Prisma schema and first migration | Approved |
| 17 | 2026-12-06 | P0-11 row-level security and tenant transactions | Approved |
| 18 | 2026-12-06 | P0-12 demo seed and npm run setup | Approved |
| 19 | 2026-12-06 | P0-13 tenant isolation test harness | Approved |
| 20 | 2026-12-06 | P0-14 sign-in with Supabase Auth | Approved |
| 21 | 2026-12-06 | P0-15 organisations, members and role guards | Approved |
| 22 | 2026-12-06 | P0-16 invitations by email | Approved |
| 23 | 2026-12-06 | P0-17 audit log module | Approved |
| 24 | 2026-12-06 | P0-18 job queue with pg-boss in the API and the worker | Approved |
| 25 | 2026-12-07 | P0-19 staging infrastructure | Approved |
| 26 | 2026-12-07 | P0-20 deploys from CI and pull request previews | Approved |
| 27 | 2026-12-07 | P0-21 logs, Sentry and OpenTelemetry | Approved |
| 28 | 2026-12-07 | P0-22 autonomy levels 1 and 2 and the pause switch | Approved |
| 29 | 2026-12-07 | P1-01 brands and the brand switcher | Approved |
| 30 | 2026-12-07 | P1-02 facts ledger | Approved |
| 31 | 2026-12-07 | P1-03 audiences | Approved |
| 32 | 2026-12-07 | P1-04 brand kit and the brand context for agents | Approved |
| 33 | 2026-12-07 | P1-05 Claude client wrapper | Approved |
| 34 | 2026-12-07 | P1-08 brand brain review and completeness score | Approved |
| 35 | 2026-12-07 | Recording the decisions on entries 26 to 34 | Approved |
| 36 | 2026-12-07 | Demo sign-in for local demos | Approved |
| 37 | 2026-12-07 | P1-09 and P1-10 strategist and strategy screen (demo scope) | Approved |
| 38 | 2026-12-07 | Weekly cycle with two gates, calendar and Today (demo scope) | Approved |
| 39 | 2026-12-07 | Merging the demo batch, recording entries 36 to 38, planning the next batch | Pending |
| 40 | 2026-12-07 | Live Claude for tonight's demo, with a fallback and a check run | Pending |
| 41 | 2026-12-07 | P3-04 assisted publishing: copy a post and mark it as posted (demo scope) | Pending |
| 42 | 2026-12-07 | P3-02 approvals inbox (demo scope) | Pending |
| 43 | 2026-12-07 | P4-02 co-founder chat (demo scope) | Pending |
| 44 | 2026-12-07 | P1-06 fill the brand brain from the business's website (demo scope) | Pending |

---

## 1. Prototype: research, ideas and critic for Balesh

- **Date:** 2026-11-15
- **Task given:** "You are Amplify, a small AI marketing factory for early-stage startups whose founding teams are all engineers with no marketing background. You will run one full cycle of the factory for one real startup, Balesh, and produce a week of ready-to-review marketing content." (Full brief, with guardrails and phases, is reflected in [prototype/balesh-cycle-1/AMPLIFY_WORKSPACE.md](prototype/balesh-cycle-1/AMPLIFY_WORKSPACE.md).)
- **What the AI did:** Ran web searches and wrote a cited Research Brief (5 trends, 3 HR talking points, 5 phrases, 3 competitors, upcoming dates), stating where research was thin. Proposed 6 campaign ideas (3 students, 2 HR, 1 universities). Scored them as the Critic on fit, voice, evidence and risk, flagged the wasta sketch (S3) and the Gulf statistic (H2), and recommended a top 4.
- **Decision:** **Edited.** "Approve top 4". S1, S2, H1 and U1 approved; S3 and H2 not used.

## 2. Prototype: drafts, second critic round, content calendar

- **Date:** 2026-11-15
- **Task given:** The Phase 2 part of the same brief: "For each approved idea, produce the finished draft", then a second critic review, the "Amplify · Balesh · Content Calendar" page and an AI Disclosure Summary.
- **What the AI did:** Wrote 4 drafts (reel script, carousel, LinkedIn post, email) with Arabic and English captions, hashtags, timing and calls to action. The Critic found 7 problems (made-up app wording, licensed audio, an overstated claim, an unlabelled example, an invented origin story, an unsupported Jordan opening, an unconfirmed promise), which were fixed. Built and published the content calendar with approve, edit and reject buttons, a "Why this post" panel and a disclosure log. Listed every remaining `[NEEDS REAL DATA]` item.
- **Decision:** **Approved.** "Approve all 4".

## 3. Product foundations

- **Date:** 2026-12-04
- **Task given:** "okay so i made a repo in my github called amplify i want us to start actually building this project with very good base architecture to be able to use this software comercially and sell it to marketing agencies and or small businesses trying to manage their social media accounts without relying on external agencies. lets start by figuring out the color scheme and the logo of the app and the general design and then moving on to the software architecture lets think of the best way to build this and separate it into features and tasks okay? if u remember how we built the rahmed website and the jiwar webapp i want the same quality"
- **What the AI did:** Read the Jiwar and Rahmeh projects to match their stack and conventions. Designed three brand directions (Indigo and Saffron, Pomegranate, Cobalt and Sun) with logos, type and a UI preview, recommending A. Wrote the PRD, the architecture (modular monolith, Postgres with row-level security, a code-driven agent workflow on the Claude API, a guardrail engine, platform adapters), ten decision records, a phased roadmap with task IDs, `CLAUDE.md` and the README. Moved the prototype into `prototype/`. Flagged the AWS Amplify name clash and the payments question.
- **Decision:** **Edited.** The founder chose direction B's colours, rejected all three logos, replaced the feature list with their own P0, P1, P2 priorities, added the daily WhatsApp recap and the "marketing co-founder" positioning, and asked for a UI style to be designed. The architecture decisions are still marked Proposed.

## 4. Brand round 2, positioning, priorities, WhatsApp recap

- **Date:** 2026-12-05
- **Task given:** "also a whatsapp message at the beggining of every morning that recaps everything from the dat before or at the end of the day. i want it to be marketed or presented as "your marketing co founder" or something along the lines of that i like the color cheme of B pomegranate but i dont like any of the logos also i want to think of a design style for the UI" (with a screenshot of the feature priority table).
- **What the AI did:** Designed six new marks in the Pomegranate palette and three UI styles shown on the same Today screen, plus Arabic and English mock-ups of the WhatsApp recap with its rules (real numbers only, no blind approvals, opt-in). Recommended the Lean-in A mark and the Soft studio style. Rewrote the PRD around the co-founder positioning and the founder's priorities, added autonomy levels, rebuilt the roadmap into P0, P1 and P2 phases, added modules (strategy, briefings, leads, email, ads, autonomy) to the architecture, and added decision records 11 to 13.
- **Decision:** **Edited.** The founder chose the Partners mark instead of the recommended Lean-in A, asked for the colour roles to be flipped (white and light colours for most of the screen, pomegranate and teal as accents), and approved Soft studio.

## 5. Brand sign-off and this log

- **Date:** 2026-12-05
- **Task given:** "Partners logo is my favorite but for the color pallete make the majority of the website white aand the lighter colors and use tge pomegranate and the teal and whatevre for accents so switch  the roles of the colors. lets go for the soft studio UI. lets an AI Usage md that we will also push to the repo regularly where it says what the task was that was given and what the AI did in that step and if i approved, declined. or edited the step"
- **What the AI did:** Made the final Partners logo files (light, dark, app icon). Built and published a brand sheet with the flipped colour roles, the Soft studio Today screen, components and rules. Rewrote `docs/brand/BRAND.md` with the new tokens and colour shares, marked decision 10 as decided, pointed roadmap tasks P0-05, P0-07 and P0-09 at the final brand, created this log with the four earlier steps, and added a rule to `CLAUDE.md` to keep it updated.
- **Decision:** **Approved.** "Commit and push". Committed as delivered, with no changes.

## 6. First commit and push

- **Date:** 2026-12-05
- **Task given:** "Commit and push"
- **What the AI did:** Recorded the decision for step 5, then committed the docs, brand files, prototype and this log as the first commit on `main` and pushed it to the GitHub repository.
- **Decision:** **Approved.** Given on 2026-12-07.

## 7. Decision records approved, Stripe for billing, P0-01 monorepo skeleton

- **Date:** 2026-12-05
- **Task given:** "approve all the ADRs and start P0-01 but for the payment provider we will use stripe"
- **What the AI did:** Marked decision records 1 to 8 and 10 to 13 as decided by the founder. Rewrote decision 9 for Stripe (Billing, Checkout, customer portal, Stripe Tax, behind the `billing` interface), noting that Stripe needs a company in a country it supports and is not a merchant of record, so tax filing stays with the company; updated the roadmap to match. On branch `p0-01-monorepo-skeleton`, built the monorepo: npm workspaces for `apps/web` (React, Vite, i18next, Arabic first), `apps/api` (NestJS, health check), `apps/worker` (NestJS standalone) and `packages/shared`, `core`, `agents`, `integrations`, `ui`, `db`; strict TypeScript; ESLint with type-aware rules; Prettier; Vitest; a lint check that fails on em or en dashes. Removed the dashes that check found in the prototype files and a duplicated header row in the architecture module table. Typecheck, lint, tests (6) and build pass, and the built API and worker start.
- **Decision:** **Approved.** "yes" to committing and pushing it as delivered, on branch `p0-01-monorepo-skeleton`.

## 8. P0-02: CI on GitHub Actions

- **Date:** 2026-12-05
- **Task given:** "merged, start P0-02"
- **What the AI did:** On branch `p0-02-ci`, added `.github/workflows/ci.yml`: on every pull request and every push to `main` it installs with `npm ci` on the Node version in `.nvmrc`, then runs format check, lint (including the dash check), typecheck, tests and build. Actions are pinned to commit hashes, the token is read only, and a newer push cancels an older run on the same pull request. Ran the same steps locally from a clean install (all pass) and confirmed a deliberately broken test makes `npm test` fail. Found that GitHub does not allow branch protection on a private repository on a free personal plan, so a red run cannot yet block the merge button; asked the founder how to proceed. The founder made the repository public ("i made it public"); the AI then turned on branch protection for `main`: the CI "Check" job must pass and the branch must be up to date before merging, the rule applies to admins too, and force pushes and deleting `main` are blocked. No review is required, so the founder can still merge their own pull requests.
- **Decision:** **Approved.** "Commit, push, open PR". Committed as delivered on branch `p0-02-ci`.

## 9. P0-03: module boundary test

- **Date:** 2026-12-05
- **Task given:** "merged, start P0-03"
- **What the AI did:** On branch `p0-03-module-boundaries`, added a `tests` workspace with `tests/module-boundaries.test.ts`. The allowed dependencies live in `tests/boundaries/rules.ts`: the 20 domain modules from ARCHITECTURE section 3, and which workspace may import which (the web app can never import server code, no package imports an app). The checker reads every import in `packages/core/src` (including type-only and dynamic imports) and fails on a dependency the table does not allow, an import that reaches inside another module instead of its `index.ts`, a folder that is not a module, or a cycle. It also fails on an undeclared or forbidden workspace import, and if the rules file and the architecture table disagree. 18 unit tests cover each rule. Proved it on the real repo by adding a forbidden `identity` to `brands` import and a `web` to `core` import: both failed with a clear reason, then were removed. Documented the workspace rules in ARCHITECTURE section 2 and the module rules in section 3.
- **Decision:** **Approved.** "Commit, push, open PR". Committed as delivered on branch `p0-03-module-boundaries`.

## 10. P0-04: pull request template

- **Date:** 2026-12-05
- **Task given:** "merged, start P0-04"
- **What the AI did:** On branch `p0-04-pr-template`, added `.github/pull_request_template.md`: the title and branch name start with the roadmap task ID, then sections for the task and its "Done when", what changed and why, and how it was verified (screenshots in Arabic and English for UI). Its checklist covers only what CI cannot check, taken from the rules in `CLAUDE.md`: row-level security and tenant isolation tests, guardrails, no invented facts, model ids and eval runs, i18n and logical CSS, runtime dependency approval, this log, and docs. Added the branch and pull request convention to the README.
- **Decision:** **Approved.** "Commit, push, open PR". Committed as delivered on branch `p0-04-pr-template`.

## 11. P0-05: design tokens and Tailwind theme

- **Date:** 2026-12-05
- **Task given:** "merged, start P0-05"
- **What the AI did:** On branch `p0-05-design-tokens`, added the design tokens to `packages/ui` (`src/tokens.ts`): light and dark colours from `BRAND.md`, fonts, a type scale with room for Arabic marks, corner radii (16px cards), a 4px spacing unit and soft shadows. They are generated into `styles/tokens.css` (plain CSS variables, dark mode through `data-theme` or the system setting) and `styles/theme.css` (a Tailwind CSS 4 theme that removes Tailwind's default colours, so off-brand classes do not exist). Tests check that the tokens equal the colour table in `BRAND.md`, that every text colour meets WCAG AA contrast in both themes, and that the committed CSS is up to date. The contrast check found that the signed-off teal and amber fail AA for small text and that white text fails on dark-mode buttons, so the AI added `accent-strong`, `warning-strong`, `on-primary` and `on-accent` to `BRAND.md` without changing any signed-off colour, and flagged it to the founder. Wired the theme into the web app with Tailwind (a build-time tool from decision 2) and checked the page in the browser in light, dark, Arabic and English.
- **Decision:** **Approved.** "Commit, push, open PR", which keeps the four added text colours. Committed as delivered on branch `p0-05-design-tokens`.

## 12. P0-06: fonts and right-to-left support

- **Date:** 2026-12-05
- **Task given:** "merged, start P0-06'"
- **What the AI did:** Asked how to load the fonts; the founder chose the recommended Fontsource packages. On branch `p0-06-fonts-rtl`, added `@fontsource-variable/alexandria`, `@fontsource-variable/inter` and `@fontsource/ibm-plex-sans-arabic` (400, 500, 600) to the web app, served from our own domain, each file limited to one script so a page downloads only what it uses. Updated the font tokens so anything marked Arabic uses IBM Plex Sans Arabic first. Added `tests/logical-css.test.ts`, which fails on physical left or right styling (CSS properties, Tailwind classes, inline styles) in the web app and the design system, with 6 unit tests, and proved it catches a real `ml-4`. Checked in the browser that the right fonts load in Arabic and English and that the layout mirrors exactly between right to left and left to right. Updated `BRAND.md` and the README.
- **Decision:** **Approved.** Chose "Fontsource packages (Recommended)" for the fonts, then "Commit, push, open PR". Committed as delivered on branch `p0-06-fonts-rtl`.

## 13. P0-07: core components and demo page

- **Date:** 2026-12-05
- **Task given:** "merged, start P0-07"
- **What the AI did:** On branch `p0-07-core-components`, built the 12 components in `packages/ui` on Radix (`radix-ui`, covered by decision 2) in the Soft studio style: Button (primary, approve, secondary, ghost), Input and TextField, Select, Dialog, Popover, Tabs, Toast, Badge, Avatar, Tooltip, EmptyState and ErrorState, plus a `UiProvider` that sets the reading direction, tooltips and toasts. Wrote its own small icons and class helper instead of adding more packages, so Radix is the only new runtime dependency. Errors use an ink outline, an icon and a sentence, never red alone; all text, including screen reader labels, comes in as props so it goes through i18n. Added a `scrim` token for the dialog backdrop. 18 component tests cover keyboard use (Tab, Enter, Space, arrow keys reversed in right to left, Escape and focus return) and screen reader wiring. Built a demo page at `/design` with every component in Arabic and English and a light or dark switch, with a test that the two languages have the same strings. Checked the dropdown, dialog, toast, dark mode and right to left in the browser. Updated `BRAND.md` and the README.
- **Decision:** **Approved.** "Commit, push, open PR". Committed as delivered on branch `p0-07-core-components`.

## 14. P0-08: app shell

- **Date:** 2026-12-05
- **Task given:** "merged, start P0-08"
- **What the AI did:** On branch `p0-08-app-shell`, added TanStack Router (decision 2) with code-based routes for the seven sections from the brand sheet (Today, Strategy, Cycles, Calendar, Approvals, Brand brain, Analytics), each a placeholder that says which roadmap phase builds it, plus a not-found page and `/design`. Built the shell: a white sidebar with the Partners logo, a brand switcher (Balesh and one example brand until brands come from the API in P1-01) and the sections, the active one in blush and pomegranate; a top bar with the page title and language switch; and the co-founder chat line, which says plainly that the chat arrives in phase 4 instead of pretending to answer. Below 1024px the sidebar becomes a drawer from the start of the line. Added `LogoMark` and `Logo` (drawn with the colour tokens, so dark mode works), `SheetContent`, a hidden-label option for Select and two icons to `packages/ui`. Added a skip link and page titles. 9 shell tests cover navigation by keyboard, the drawer, the brand switcher, the chat line, the not-found page, Arabic and a route for every section. Checked in the browser at 1280px, 768px and 375px, in Arabic and English, with no sideways scrolling. Updated the architecture and the README.
- **Decision:** **Approved.** "Commit, push, open PR". Committed as delivered on branch `p0-08-app-shell`.

## 15. P0-09: logo assets

- **Date:** 2026-12-06
- **Task given:** "merged, start P0-09"
- **What the AI did:** On branch `p0-09-logo-assets`, wrote `scripts/generate-brand-assets.mjs` (run with `npm run brand-assets`), which renders the logo sources in `docs/brand/logo` into `apps/web/public` with a locally installed Chrome or Edge, so the brand fonts load from the Fontsource packages and no new dependency is needed. It makes `favicon.svg` (the app icon), `favicon.ico` (16, 32 and 48 pixels), `icon-192.png` and `icon-512.png`, a maskable `icon-maskable-512.png` and a 180 pixel `apple-touch-icon.png` (white full bleed with the mark inside the safe zone), and a 1200 by 630 `social-preview.png` with the mark, the wordmark in Alexandria 600 and the tagline in English and Arabic. Added `manifest.webmanifest` and, in `index.html`, the icon links, light and dark theme colours, and Open Graph and Twitter tags; the image address stays relative until the domain is set in P5-04. Added `tests/brand-assets.test.ts`, which checks the image sizes, the icon file, that the manifest and `index.html` point at files that exist, and that the favicon matches the brand source. Checked in the browser that every file is served with the right type and size. Updated `BRAND.md` and the README.
- **Decision:** **Approved.** "Commit, push, open PR". Committed as delivered on branch `p0-09-logo-assets`.

## 16. P0-10: Prisma schema and first migration

- **Date:** 2026-12-06
- **Task given:** "merged, start P0-10"
- **What the AI did:** On branch `p0-10-prisma-schema`, added Prisma 7.10.1 to `packages/db` (Prisma is decision 2). Prisma 7 needs its Postgres driver adapter, so the new runtime packages are `@prisma/client`, `@prisma/adapter-pg` and `pg`; the `prisma` command-line tool is a dev dependency (`npm audit` reports a ReDoS advisory in a library inside that tool only). Wrote the schema for identity (users keyed by the Supabase Auth id, organisations as business or agency, memberships with the roles owner, admin, editor, reviewer), brands and audit events, with snake_case names and `org_id` on every tenant-owned table. Generated the first migration and added a trigger that makes `audit_events` append-only. Added `createDbClient`, a schema test (tables, `org_id` on tenant-owned tables, snake_case, the audit trigger) and 5 database tests (members and brands, one membership per user, cascade deletes, the audit log refusing update, delete and truncate). Added `docker-compose.yml` and `.env.example` for a local Postgres, and a Postgres service in CI that applies the migrations to a clean database and fails if the schema and migrations disagree. Docker Desktop crashed on this computer on leftover socket files, so the AI checked the migration with Prisma's built-in local Postgres instead: it applied cleanly to an empty database, Prisma found no difference from the schema, and all tests passed. Row-level security is left to P0-11. Updated the README and the architecture.
- **Decision:** **Approved.** "Commit, push, open PR", which keeps the new runtime packages `@prisma/client`, `@prisma/adapter-pg` and `pg`. Committed as delivered on branch `p0-10-prisma-schema`.

## 17. P0-11: row-level security and tenant transactions

- **Date:** 2026-12-06
- **Task given:** "merged, start P0-11"
- **What the AI did:** On branch `p0-11-row-level-security`, added a migration that creates the application role `amplify_app` (no superuser, cannot bypass row-level security), enables and forces row-level security on all five tables, and adds policies: brands, memberships and audit events are limited to the current organisation; a user can also read their own memberships, the organisations they belong to and the members of the current organisation; audit events can be read and appended but never changed. Added `withTenant` and `withUser` to `@amplify/db`, which run work in one transaction with the tenant set and the role switched, both ending with the transaction, and refuse ids that are not UUIDs. Added 10 isolation tests: with no tenant every table shows nothing and accepts nothing; a tenant cannot read, create, change, move or delete another tenant's brands, memberships or audit events; a user sees only their own organisations before choosing one; the tenant does not leak to the next query on the connection; and every table has forced row-level security with policies, so a new table without them fails the test. Checked on Prisma's local Postgres (Docker Desktop still does not start): the migration applied cleanly, Prisma found no difference from the schema, and all tests passed. Wiring `withTenant` into each API request waits for sign-in (P0-14) and the isolation harness (P0-13). Updated the architecture and the README.
- **Decision:** **Approved.** "Commit, push, open PR". Committed as delivered on branch `p0-11-row-level-security`.

## 18. P0-12: demo seed and `npm run setup`

- **Date:** 2026-12-06
- **Task given:** "merged, start P0-12"
- **What the AI did:** On branch `p0-12-seed`, added `packages/db/src/seed.ts`: one agency ("Demo agency") with three brands, Balesh first, then "Example café" and "Example clinic", and one business ("Demo business") with "Example shop", plus four demo users (agency owner, editor and client reviewer, and the business owner) with `.example` addresses. Only Balesh is real, from the prototype; its website is not recorded there, so it is left empty rather than invented, and every other name says it is an example or a demo. Fixed ids make the seed safe to run again, and it refuses to run in production. Added `npm run db:seed` and `npm run setup` (local Postgres in Docker, migrations, seed) and a CI step that seeds the clean database. Added 5 tests: the naming rule, the shape of the demo, running twice without duplicates, and that each owner sees only their own brands through row-level security. Running the database test files in parallel on Prisma's local Postgres exposed that its connections share one session, so the database tests now run one file at a time. Checked on Prisma's local Postgres (Docker Desktop still does not start): migrate, seed twice and all tests passed; `npm run setup` itself was not run because it starts Docker. Updated the README.
- **Decision:** **Approved.** "Commit, push, open PR". Committed as delivered on branch `p0-12-seed`.

## 19. P0-13: tenant isolation test harness

- **Date:** 2026-12-06
- **Task given:** "merged, start P0-13"
- **What the AI did:** On branch `p0-13-tenant-isolation-harness`, added tenancy to the API (`apps/api/src/tenancy`): every route has one scope, organisation by default (its path carries `:orgId`), `@UserScoped()` or `@Public()`; a global `TenancyGuard` signs the caller in through an `Authenticator` and answers 404 when they are not a member of the organisation in the path; `@Tenant()` hands handlers the tenant for `withTenant`. Until sign-in arrives in P0-14 the authenticator signs nobody in, so every non-public route answers 401. Marked the health check `@Public()`. Built the harness in `apps/api/test/isolation`: it reads every route from the controllers, and for each organisation route checks 401 without sign-in, 404 for another organisation's user on the victim's path and with their own `:orgId` plus the victim's ids, and not 404 for a real member, restoring the demo data before each route. A route without `:orgId` or a scope fails, and so does a path parameter with no fixture. Proved the harness on test controllers: it passes a correct endpoint and catches a leaky one, an unscoped one and an unknown parameter. The real API has only the public health check today, so the harness runs on it with nothing to report; every endpoint added from now on is checked automatically. Used Node's built-in `fetch` instead of adding Supertest. Checked on Prisma's local Postgres (Docker Desktop still does not start) and smoke-tested the built API. Updated the architecture and the README.
- **Decision:** **Approved.** "Commit, push, open PR". Committed as delivered on branch `p0-13-tenant-isolation-harness`.

## 20. P0-14: sign-in with Supabase Auth

- **Date:** 2026-12-06
- **Task given:** "merged, start P0-14. give me exact instructions to turn on autofix"
- **What the AI did:** Asked about runtime packages and the Supabase project; the founder chose `jose` for the API and `@supabase/supabase-js` for the web app, and said a Supabase project exists. On branch `p0-14-supabase-auth`, added `SupabaseAuthenticator` to the API: it accepts only bearer tokens signed with the project's asymmetric keys (from its JWKS), from the project's issuer, for `authenticated` users, unexpired, with a UUID subject and an email, and mirrors a new user into `users` on their first request. Added `GET /api/me` (user scoped), which the isolation harness now covers. Added `/sign-in` (email and password, magic link, Google) and `/sign-up` (email and password with email confirmation, Google) to the web app in Arabic and English, a guard that sends signed-out visitors to sign in, and a sign-out button; Supabase errors become plain sentences. 9 tests reject every kind of bad token (missing, malformed, other key, changed payload, expired, other issuer or audience, unsigned, shared-secret algorithm, bad subject), 3 HTTP tests run `/api/me` against a real database, and 11 web tests cover the flows with a stand-in Supabase. The Supabase values were not in `.env` yet, so sign-in was not tried against the real project; the screens were checked in the browser in Arabic, English and dark mode with a placeholder project, which was removed afterwards. Also gave the founder steps to turn on Auto-fix. Updated the architecture, the README and `.env.example`.
- **Decision:** **Approved.** Chose "jose + supabase-js (Recommended)" for the packages and "I have one" for the Supabase project, then "Commit, push, open PR". Committed as delivered on branch `p0-14-supabase-auth`; sign-in against the real project is still to be tried once its values are in `.env`.

## 21. P0-15: organisations, members and role guards

- **Date:** 2026-12-06
- **Task given:** "merged, start P0-15"
- **What the AI did:** Asked before adding a runtime package; the founder chose zod for checking request bodies, added to `packages/core` only. On branch `p0-15-orgs-roles`, added the `identity` module to `packages/core`: the role ranking (reviewer, editor, admin, owner), input schemas, and functions to create, read and update an organisation and to list, change and remove members. Admins manage members, only an owner may touch an owner, and an organisation always keeps one owner, with a row lock so two owners cannot remove each other at once. Added `@RequireRole()` to the API: `TenancyGuard` answers 403 to a member below the route's role, and 403 to any organisation route that declares no role. Added `DomainError` to `packages/shared` and a filter that turns it into 404, 403, 409 or 400. Added `/api/orgs` routes (create, read, rename, list members, change a role, remove a member), each with its role. The isolation harness now fails any organisation route without a role and finds a member id to attack with; it caught that changing a role checked the body before looking up the member, answering 400 instead of 404 to another organisation, which the AI fixed in core rather than in the harness. Gave the demo memberships fixed ids. Added HTTP tests for each role's limits, owner-only changes, the last owner and a member from another organisation, and a harness test for a route that forgot its role. All checks passed on Prisma's local Postgres (Docker Desktop still does not start). Invitations are left to P0-16. Updated the architecture and the README.
- **Decision:** **Approved.** Chose "Add zod (Recommended)", then "Commit, push, open PR". Committed as delivered on branch `p0-15-orgs-roles`.

## 22. P0-16: invitations by email

- **Date:** 2026-12-06
- **Task given:** "merged, start P0-16"
- **What the AI did:** Asked how emails should go out with no email provider chosen; the founder chose "Mailer interface, link logged (Recommended)", so no new package or account. On branch `p0-16-invitations`, added an `invitations` table with row-level security (the current organisation only, never deleted) and one open demo invitation per demo organisation. Added invitations to the `identity` module: an admin invites an address with a role (only an owner invites an owner), a current member cannot be invited, inviting again replaces the earlier invitation, and admins can list and revoke. The link carries a random token of which only the hash is stored; it works for 7 days and once, and only for the account with the invited email. Added the API routes, a `Mailer` with a development mailer that writes the email to the log (never the link in production), and the email text in Arabic and English. Added the `/invite/<token>` page in the web app, in Arabic and English: it shows the organisation and the role and joins on Accept, and explains a wrong account, an expired, withdrawn or used link, and a link that does not work. Signing in or signing up now returns people to the page they were going to, only within the site; building this exposed an endless redirect, which the AI fixed. Added 31 API tests (8 new for invitations, plus the isolation harness on the new routes), 2 database tests, 2 email tests and 6 web tests. All checks passed on Prisma's local Postgres (Docker Desktop still does not start). In the browser, without Supabase values in `.env`, only the redirect from an invitation to sign-in and back could be checked. Accepting with a real account, and a page for admins to invite from, are not done. Updated the architecture, the README and `.env.example`.
- **Decision:** **Approved.** Chose "Mailer interface, link logged (Recommended)", then "Commit, push, open PR". Committed as delivered on branch `p0-16-invitations`; accepting with a real Supabase account is still to be tried.

## 23. P0-17: audit log module

- **Date:** 2026-12-06
- **Task given:** "merged, start P0-17"
- **What the AI did:** On branch `p0-17-audit-log`, added the `audit` module to `packages/core`: a fixed list of actions, `recordAudit`, which writes an event inside the same transaction as the change it records, and a paged reader. The `identity` module now records organisations created and renamed, role changes (with the role before and after), removals, invitations created and revoked, and members joining through an invitation; a refused change records nothing, and no token reaches the log. Sign-ins are recorded by the API's Supabase authenticator the first time it sees a session, once even when two first requests arrive together, with the sign-in method and no organisation. Added `GET /api/orgs/:orgId/audit-events` for admins and owners, which the isolation harness covers. Added 6 tests over a real database. No new tables or packages: `audit_events` was already in place and append-only. All checks passed on Prisma's local Postgres (Docker Desktop still does not start). Sign-ins from the real Supabase project are not tried yet. Updated the architecture and the README.
- **Decision:** **Approved.** "Commit, push, open PR". Committed as delivered on branch `p0-17-audit-log`; sign-ins from the real Supabase project are still to be tried.

## 24. P0-18: job queue with pg-boss in the API and the worker

- **Date:** 2026-12-06
- **Task given:** "merged, start P0-18"
- **What the AI did:** Asked before adding the runtime package; the founder chose "Add pg-boss (Recommended)", the queue already chosen in ADR 3. On branch `p0-18-job-queue`, added pg-boss 12 to `packages/db` behind a small `JobQueue` interface with one list of jobs and their payloads, and `sendInTransaction`, which queues a job only if the surrounding database transaction commits. The API now starts the queue as a sender and sends a `system.ping` job each time it starts; the worker now connects to the database, runs the queue's upkeep and takes every job with its handler, and a missing handler fails the type check and a test. Added 3 database tests (a job runs; a job sent in a rolled back transaction never exists while a committed one runs; the application role cannot reach the queue's schema), 1 API test and 2 worker tests, including a job sent by another process running in the worker. Ran the built API and worker as two processes on Prisma's local Postgres: the ping the API sent at start ran in the worker about 1.3 seconds later. All checks passed (Docker Desktop still does not start). `npm audit` reports no new advisory. Updated the architecture and the README.
- **Decision:** **Approved.** Chose "Add pg-boss (Recommended)", then "Commit, push, open PR". Committed as delivered on branch `p0-18-job-queue`.

## 25. P0-19: staging infrastructure

- **Date:** 2026-12-07
- **Task given:** "merged, start P0-19"
- **What the AI did:** Asked where staging should run. For the containers the founder asked "what is free", so the AI checked current pricing (Fly.io's Free plan from 23 November 2026, Azure Container Apps' free grant, Supabase's free plan, Vercel's non-commercial Hobby plan) and asked again; the founder chose "Cloudflare Pages (Recommended)" for the web app and left the containers to "whatever is suitable for the demo/mvp that this is for for now", so the AI chose Fly.io's Free plan and recorded it as ADR 14. The founder also said the accounts do not exist yet ("Not yet, write it ready to apply") and approved installing the Terraform CLI, which the AI did with winget. On branch `p0-19-terraform-staging`, added Terraform for a Supabase project in Frankfurt (with sign-in returning to any page of the web app) and a Cloudflare Pages project, with outputs for every value the apps need; a Dockerfile that builds the API and the worker; Fly.io configs for both in Frankfurt (the API sleeps when idle); `VITE_API_URL` in the web app and CORS on the API that allows only the web app; and `npm run db:check`, which confirms the database role can run the system paths, switch to `amplify_app` and install the queue, now also run in CI. CI also checks the Terraform's format and validity. Wrote `docs/STAGING.md`, the runbook from accounts to a working staging and back down. Checked: `terraform validate` passes with the real provider schemas; a clean copy built the way the Dockerfile does, with development packages removed, ran in production mode, answered health and CORS checks and ran a job from the API in the worker. Not checked: Docker Desktop still does not start, so the image itself was not built here, and nothing was applied to Supabase, Cloudflare or Fly.io, since the accounts do not exist yet. All checks passed. Updated the architecture, the README and `.env.example`.
- **Decision:** **Approved.** Chose "Cloudflare Pages (Recommended)", left the containers to "whatever is suitable for the demo/mvp that this is for for now", chose "Not yet, write it ready to apply" and "Yes, install it (Recommended)", then "Commit, push, open PR". Committed as delivered on branch `p0-19-terraform-staging`; nothing is applied to Supabase, Cloudflare or Fly.io yet.

## 26. P0-20: deploys from CI and pull request previews

- **Date:** 2026-12-07
- **Task given:** "okay i need u to work faster and commit with less asks for me i need u to be autonomous and finish most of this project before i wake up in the morning", with merging allowed: "add if extra checks and tests are needed for ci then merge once it is sage and ci is green but take the necessary percaussions"
- **What the AI did:** Started the overnight run with P0-20 on branch `p0-20-deploys`. Added `.github/workflows/deploy-staging.yml`: after CI passes on main it migrates the staging database, checks it, deploys the worker and the API to Fly.io with the commit as `GIT_SHA`, uploads the web app to Cloudflare Pages, then runs `scripts/check-live.mjs`, which waits until `/api/health` reports the merged commit and the web app loads. Added `.github/workflows/preview.yml`: each pull request from this repository gets the web app at `pr-<number>` on the Pages project, talking to the staging API; forks get nothing, and it never uses `pull_request_target`. Both are skipped until the repository variable `STAGING_ENABLED` is `true`, so nothing changes until staging exists. The health check now reports the running commit; the API also allows browser calls from previews when `APP_PREVIEW_HOST` is set (one subdomain, https only, tested against look-alikes); Terraform allows sign-in to return to previews and outputs the preview host. No new package: wrangler and flyctl run as pinned tools in CI only. Added a CI job that lints every workflow with actionlint (a pinned image, CI only), since the deploy workflows would otherwise first run when staging exists. Raised the timeout of one slow isolation harness test that went past 5 seconds on a busy machine. Checked: unit and CORS tests, `terraform validate`, and `check-live.mjs` against a local stand-in (passes on the right commit, fails on a wrong one). Not checked: the workflows have not run against real accounts, since staging does not exist yet, so "a merge is live on staging" is ready but not shown. Wrote section 7 of `docs/STAGING.md` (tokens, secrets, variables, migration rules, the preview's limits). Updated the architecture and the README.
- **Decision:** **Approved.** Chose "Approved" when going through the overnight entries on 2026-12-07. Kept as merged in pull request 20.

## 27. P0-21: logs, Sentry and OpenTelemetry

- **Date:** 2026-12-07
- **Task given:** "okay i need u to work faster and commit with less asks for me i need u to be autonomous and finish most of this project before i wake up in the morning", with Sentry and OpenTelemetry pre-approved ("@anthropic-ai/sdk,Sentry and OpenTelemetry,@tanstack/react-query,Anything an ADR names")
- **What the AI did:** On branch `p0-21-observability`, added `@amplify/shared/server`, a Node-only entry the web app cannot import (the boundary test now allows this one subpath for the API and the worker only): a request and job context, a JSON line logger that Nest uses in production, and Sentry setup. Every API request gets an id (the caller's `X-Request-Id` when it is safe, otherwise a new one) that comes back in the response header and in every error answer, is on every log line, and is the `request_id` tag of the Sentry event. A new error filter replaces the domain error filter: domain and HTTP errors answer as before plus the id, and anything else is logged with its stack, reported to Sentry and answered with a plain 500. Worker jobs run in their job's context, and a failed job is logged and reported with its job id, then retried as before. Added the runtime package `@sentry/node` 11 (pre-approved) to `packages/shared`; Sentry starts only when `SENTRY_DSN` is set, loaded with `node --import`, and collects no user details, cookies, bodies, query values, database queries or model inputs, with sign-in headers and invitation tokens removed. Traces use Sentry's built-in OpenTelemetry and stay off unless a sample rate is set; no separate OpenTelemetry exporter and no pino, recorded as ADR 15 (Proposed, for the founder to confirm). The web app keeps the request id of a failed call and shows it as a reference when it cannot explain the error, in Arabic and English. Added 21 tests across shared, API, worker, web and the boundary check. Ran the built API with JSON logs: the header, the error answer and the log lines carried the id. Not checked: no Sentry project exists, so no event has reached Sentry. Updated the architecture, the staging runbook, the Fly.io configs, the README and `.env.example`.
- **Decision:** **Approved.** Chose "Approved" when going through the overnight entries on 2026-12-07. Kept as merged in pull request 21. ADR 15 is now Accepted.

## 28. P0-22: autonomy levels 1 and 2 and the pause switch

- **Date:** 2026-12-07
- **Task given:** "okay i need u to work faster and commit with less asks for me i need u to be autonomous and finish most of this project before i wake up in the morning"
- **What the AI did:** On branch `p0-22-autonomy`, added the `autonomy` module to `packages/core`. Two new tables with row-level security, `autonomy_settings` (one level per organisation and kind of action: social posts, emails, WhatsApp, comment replies, ads; no row means level 1, and the database refuses levels outside 1 to 3) and `autonomy_pauses` (the pause switch), so the module keeps to its own tables and asks `identity` for the organisation and for membership. `decide` checks the pause switch, then the level: level 1 lets nothing out, level 2 lets out an item a current member of the same organisation approved, and an allowed action gets a frozen `OutgoingPermit`. The permit type lives in `@amplify/shared` so the platform adapters can demand one, and a new repository test fails if anything outside the autonomy module makes a permit. Level 3 is refused (`level_not_available`) until P2. Added routes: read (reviewer), change a level (owner only), pause (any editor, since stopping should be easy) and resume (admin); level changes, pauses and resumes go to the audit log. The demo seed resets the demo organisations to level 1 and unpaused. Added 6 API tests over a real database, 2 database isolation tests, 2 permit tests and a test that the feature list matches the database; the isolation harness covers the new routes. No outgoing action exists yet, so "every outgoing action calls it" is enforced by the permit for the adapters still to come. There is no screen for the levels or the pause switch yet; the role choices (editor pauses, admin resumes, owner raises levels) are the AI's and open to change. Updated the architecture and the README.
- **Decision:** **Approved.** Chose "Approved" when going through the overnight entries on 2026-12-07. Kept as merged in pull request 22.

## 29. P1-01: brands and the brand switcher

- **Date:** 2026-12-07
- **Task given:** "okay i need u to work faster and commit with less asks for me i need u to be autonomous and finish most of this project before i wake up in the morning", with `@tanstack/react-query` pre-approved
- **What the AI did:** On branch `p1-01-brands`, added the `brands` module to `packages/core` (create, list, read, rename, change the website, archive, restore, each in the audit log) and its API routes: everyone reads, editors add and change, admins archive and restore. A business account keeps one active brand and an agency one per client; this limit is the AI's reading of the PRD ("one business, or one agency with many client brands") and is open to change. Websites must be http or https. A malformed id in the address now answers 404 instead of reaching the database, for brands and also for members and invitations. In the web app, added the runtime package `@tanstack/react-query` 5 (pre-approved), a workspace that loads the signed-in person's organisations and brands and remembers the chosen organisation and brand on the device, a brand switcher fed by the API (with an organisation picker for people in more than one), a Brands page to switch, add, rename, archive and restore by role, and a panel that asks someone with no organisation to create one; all text in Arabic and English. Removed the placeholder brand list. Added 7 API tests over a real database, 6 web tests, and changed the shell tests to use a stand-in API. Not checked: the screens were not opened in a browser, since signing in needs the Supabase values that are not in `.env` yet. Updated the architecture and the README.
- **Decision:** **Approved.** Chose "Approved" when going through the overnight entries on 2026-12-07. Kept as merged in pull request 23.

## 30. P1-02: the facts ledger

- **Date:** 2026-12-07
- **Task given:** "okay i need u to work faster and commit with less asks for me i need u to be autonomous and finish most of this project before i wake up in the morning"
- **What the AI did:** On branch `p1-02-facts`, added the `facts` table (claim, value, unit, source, source detail, who verified it and when, check date, retired date) with row-level security and a foreign key that keeps each fact inside its brand's organisation, and the facts functions in the `brands` module. A fact added by a team member is verified by them and must be checked again after 90 days unless they choose another length or none; the 90 days is the AI's choice and open to change. A fact found by an agent or the onboarding crawl is stored unverified. Agents may read only verified facts that are not past their check date; expired and unverified facts become questions for the owner, expired ones first. Confirming a fact verifies it again for the same length of time, a correction verifies it again, and retiring a fact keeps it to explain past drafts. Added API routes (everyone reads, editors add, correct, confirm and retire; each change in the audit log) and the Brand brain page in Arabic and English: questions first with "Still true", "It changed" and "No longer true", then the facts with their status, and a form to add one. Reviewers see how many questions wait for an editor. The demo seed adds two facts to the example café, one checked and one past its check date. Added 7 API tests over a real database, a database isolation test, and 4 web tests; the isolation harness covers the new routes. Not checked: the page was not opened in a browser, since signing in needs the Supabase values that are not in `.env` yet. Updated the architecture and the README.
- **Decision:** **Approved.** Chose "Approved" when going through the overnight entries on 2026-12-07. Kept as merged in pull request 24.

## 31. P1-03: audiences

- **Date:** 2026-12-07
- **Task given:** "okay i need u to work faster and commit with less asks for me i need u to be autonomous and finish most of this project before i wake up in the morning"
- **What the AI did:** On branch `p1-03-audiences`, added the `audiences` table (name, language, dialect, register, platforms, tone notes, up to 5 example posts, archived date) with row-level security and the brand foreign key through the organisation, and the audience functions in the `brands` module. An audience cannot be saved without a language and a dialect of that language: the input schema, the API (400) and a database check all refuse it, and a test keeps the database's dialect list the same as the one in `@amplify/shared`. The dialect list (Jordanian, Egyptian, Saudi, Emirati and Modern Standard Arabic; British and American English) and the platform list are the AI's choices for the first markets and open to change. Added API routes (everyone reads; editors add, change, archive and restore; each change in the audit log) and an Audiences tab on the Brand brain page in Arabic and English: each audience shows its dialect, register and platforms, and the form picks a dialect of the chosen language so the two always fit. The demo seed adds two audiences to the example café in two dialects. Added 5 API tests over a real database, a database isolation test that also shows the database refusing a mismatched dialect, 3 input tests and 4 web tests; the isolation harness covers the new routes. Not checked: the page was not opened in a browser, since signing in needs the Supabase values that are not in `.env` yet. Updated the architecture and the README.
- **Decision:** **Approved.** Chose "Approved" when going through the overnight entries on 2026-12-07. Kept as merged in pull request 25.

## 32. P1-04: the brand kit and the brand context for agents

- **Date:** 2026-12-07
- **Task given:** "okay i need u to work faster and commit with less asks for me i need u to be autonomous and finish most of this project before i wake up in the morning"
- **What the AI did:** On branch `p1-04-brand-kit`, added the `brand_kits` table (one per brand, row-level security): the voice in a few sentences, what the voice does and never does, banned phrases, rules for every draft, a hashtag limit (0 to 30, checked by the database too), colours as #RRGGBB, fonts, image style and up to 10 competitors with website and notes. Editors save the whole kit at once (in the audit log); everyone reads it. For "shown to every agent", the `brands` module now gathers the brand, its kit, its active audiences and only its checked, current facts into one brand context, and `packages/agents` renders it as the same text for every agent, starting with a line that tells the agent the brand's text is information about the brand, not instructions, and repeating the rule against invented numbers, names, quotes and testimonials. A new route returns that exact text, and the Brand brain page shows it under "What agents see", next to a new "Voice and rules" tab. Also added the brand rules guardrail check: banned phrases as whole words in any case, with Arabic diacritics and letter variants folded, and the hashtag limit. Nothing calls the context or the check yet, since no agent runs before P1-05; this text is a new prompt part, and there is no eval suite yet to run it against, so the first eval run should cover it. The kit's limits and the wording of the context are the AI's choices and open to change. The demo seed adds an example kit to the example café. Added 3 API tests over a real database, a database isolation test, 6 agents tests and 5 web tests; the isolation harness covers the new routes. Not checked: the page was not opened in a browser, since signing in needs the Supabase values that are not in `.env` yet. Updated the architecture and the README.
- **Decision:** **Approved.** Chose "Approved" when going through the overnight entries on 2026-12-07. Kept as merged in pull request 26.

## 33. P1-05: the Claude client wrapper

- **Date:** 2026-12-07
- **Task given:** "okay i need u to work faster and commit with less asks for me i need u to be autonomous and finish most of this project before i wake up in the morning", with `@anthropic-ai/sdk` pre-approved ("@anthropic-ai/sdk,Sentry and OpenTelemetry,@tanstack/react-query,Anything an ADR names")
- **What the AI did:** On branch `p1-05-claude-client`, read the Claude API reference first, then added the runtime package `@anthropic-ai/sdk` 1.17 (pre-approved) and `zod` (already used in `packages/core`) to `packages/agents`. Added `packages/agents/src/models.ts`, the one model config: the agent steps, the model, effort and token ceiling of each (every step on `claude-opus-5-5` for now, effort high, medium for onboarding and the daily recap), server-side fallback on refusals set to the API's default routing, 3 retries, and list prices; a new repository test fails if a model id appears anywhere else. Added `ClaudeClient.run`: it streams each call, sends the brand context and the agent's instructions as two cached blocks, constrains the answer to a schema when one is given and checks it again, and always returns a usage record (model asked for and model that answered, tokens over every model that ran, cost from list prices, latency, stop reason, refusal category, request id, status), also when the API fails after its retries. A refusal, a cut-off answer or an answer that does not fit the schema never comes back as output. Recorded the design as ADR 16 (Proposed, for the founder to confirm): the effort levels, the fallback choice and the price table are the AI's. Added 7 client tests with a stand-in for the API and 2 repository tests. Not checked: no call was made to the real API (no key in `.env`, and calls cost money), so streaming, caching and fallback have only been checked against the SDK's types and a stand-in. No eval suite exists yet, so no eval run was possible. `npm audit` shows no new advisory (the 3 known Prisma ones remain). Updated the architecture, the README and `.env.example` (`ANTHROPIC_API_KEY`, empty).
- **Decision:** **Approved.** Chose "Approved" when going through the overnight entries on 2026-12-07. Kept as merged in pull request 27. ADR 16 is now Accepted.

## 34. P1-08: the brand brain review and its completeness score

- **Date:** 2026-12-07
- **Task given:** "okay i need u to work faster and commit with less asks for me i need u to be autonomous and finish most of this project before i wake up in the morning"
- **What the AI did:** Skipped P1-06 and P1-07 for now, since the onboarding crawl and interview call Claude and the web, and no key is set; took P1-08, which needs neither. On branch `p1-08-brain-review`, added the `brain_reviews` table (row-level security) and a review in the `brands` module: the brain has seven sections (basics, facts, audiences, voice, guardrails, visual identity, competitors), each empty, not confirmed, confirmed, or changed since confirmed. Confirming stores a fingerprint of the section as it is, so editing a section after it was confirmed asks for it again, and editing one section leaves the others confirmed. Facts count as filled only when there is a checked fact and no open question, and cannot be confirmed while questions are open. The completeness score gives half for each filled section and half for each confirmed one. The owner and admins confirm (the task says "owner confirms"; letting admins confirm too, and the score's weighting, are the AI's choices and open to change); everyone can see the review. The Brand brain page now opens on a Review tab with the score, each section's state, Confirm and Edit, which opens the tab where that section is changed. Added 4 API tests over a real database, a database isolation test and 3 web tests; the facts tests now open the Facts tab first; the isolation harness covers the new routes. Not checked: the page was not opened in a browser, since signing in needs the Supabase values that are not in `.env` yet. Updated the architecture and the README.
- **Decision:** **Approved.** Chose "Approved" when going through the overnight entries on 2026-12-07. Kept as merged in pull request 28.

## 35. Recording the decisions on entries 26 to 34

- **Date:** 2026-12-07
- **Task given:** "Go through them", then "Commit, push, open PR"
- **What the AI did:** On branch `ai-usage-decisions`, asked the founder for a decision on each overnight entry (26 to 34) and recorded each answer as given: all Approved, each with the pull request it was merged in. Marked ADR 15 (logs, Sentry and OpenTelemetry) and ADR 16 (the Claude client) as Accepted, since the founder approved the entries that proposed them. Entry 6 is still Pending; it was not part of this list. Then committed, pushed and opened a pull request.
- **Decision:** **Approved.** Given on 2026-12-07. Kept as merged in pull request 29.

## 36. Demo sign-in for local demos

- **Date:** 2026-12-07
- **Task given:** "start the next batch auronomouslky but remember this is for a demo not a full ship so build accordingly"
- **What the AI did:** Chose the batch for a demo of the core loop: demo sign-in, the monthly plan, a thin weekly cycle with both approval gates, then a thin calendar and Today screen. On branch `demo-sign-in`, since no Supabase project is set up and the demo users could not sign in, added a demo sign-in (ADR 17, Proposed): with `DEMO_SIGN_IN` and `VITE_DEMO_SIGN_IN` set to true and Supabase left empty, the sign-in page offers one button per seeded demo user, and the API accepts only seeded `.example` users that already exist. It is off in production and whenever Supabase is configured, and changes no role or tenant check. Added 3 API tests and 4 web tests. Updated `.env.example` and the README. Not checked: the app was not opened in a browser yet; that is planned once the batch has screens to show.
- **Decision:** **Approved.** Given on 2026-12-07. Kept as merged in pull request 31.

## 37. P1-09 and P1-10: the strategist and the strategy screen (demo scope)

- **Date:** 2026-12-07
- **Task given:** "start the next batch auronomouslky but remember this is for a demo not a full ship so build accordingly"
- **What the AI did:** On branch `p1-09-strategist` (on top of `demo-sign-in`), added the monthly plan: goals with a KPI and a target, content pillars per audience, the channel mix with posts a week, key dates with a source, and data requests. The strategist prompt (`strategist@1`) asks Claude for the plan against a schema; since no key is set, a prepared demo plan is built by code from the brand brain instead (ADR 18, Proposed): pillars follow the audiences, channels follow their platforms, targets stay empty and become questions, and key dates come from a short fixed list with Wikipedia sources. Added plan guardrails: a key date needs a source and must fall in the month, a number in a goal needs a checked fact behind it, and a pillar may only name the brand's audiences. Added the `strategy_plans` table (row-level security, one plan per brand and month) and the `strategy` module, with API routes: everyone reads, editors have it written and edit it, the owner and admins approve or reopen it (each in the audit log). The Strategy page in Arabic and English shows next month's plan, its guardrail findings, a demo label, and lets people write, edit the summary and goals, approve and reopen. Added 7 agents tests, 4 API tests over a real database, a database isolation test and 4 web tests; the isolation harness covers the new routes. The AI's choices, open to change: admins approve, posts a week in the demo plan (3 on the main channel, 2 elsewhere), and the key date list. Not checked: no Claude call was made, and no eval run was possible (no suite yet); the page was not opened in a browser yet.
- **Decision:** **Approved.** Given on 2026-12-07. Kept as merged in pull request 32.

## 38. The weekly cycle with its two gates, the calendar and Today (demo scope)

- **Date:** 2026-12-07
- **Task given:** "start the next batch auronomouslky but remember this is for a demo not a full ship so build accordingly"
- **What the AI did:** On branch `p2-cycle-demo` (on top of `p1-09-strategist`), built a thin version of Phase 2 and the start of Phases 3 and 4 so the core loop can be shown. **Agents:** ideation, critic and production prompts (`ideation@1`, `critic@1`, `production@1`) with schemas, and prepared demo writers built by code from the plan and the brand brain (ADR 18): six ideas, one audience each, a critic that recommends four and flags ideas that need a missing fact, and drafts with captions, carousel slides, hashtags within the brand's limit and data requests. **Guardrails:** `checkDraft` flags banned phrases, too many hashtags, numbers no checked fact supports and captions over the platform limit; drafts are checked when written and after every edit. **Data:** `cycles`, `cycle_ideas` and `content_items` with row-level security and foreign keys that keep each row in its organisation; a cycle week starts on a Sunday. **API:** start a cycle (needs an approved plan; editors), ask for new ideas (editors), approve ideas (owner and admins), edit a draft (editors), approve drafts, which schedules them across the week (owner and admins); the calendar (four weeks of approved posts) and Today (plans to write or approve, cycles at a gate, posts in the next seven days, counted from rows, nothing written by a model). **Web:** Cycles, one cycle with its steps and both gates, Calendar and Today, in Arabic and English. Also added `npm run demo`, which starts the API and the web app with demo sign-in, and a README section on how to run and show the demo. Tests: 7 agents tests, 4 API tests over a real database, a database isolation test, 8 web tests; the isolation harness covers the new routes. Checked in the browser: signed in as the demo agency owner, wrote and approved the café's plan, started a cycle, approved four ideas and four drafts, and saw them on the calendar and Today, in Arabic and English; fixed what that showed (the page title on a cycle's page, Arabic wording around Latin brand names, repeated page titles). The AI's choices, open to change: six ideas a cycle, admins at both gates, one post a day at 15:00 UTC, the demo texts. Not done: no Claude call or eval run; no agent run records, queue, retries or live progress; no publishing.
- **Decision:** **Approved.** Given on 2026-12-07. Kept as merged in pull request 33.

## 39. Merging the demo batch, recording entries 36 to 38, and planning the next batch

- **Date:** 2026-12-07
- **Task given:** "Yes, merge all three", then "Approve entries 36, 37 and 38 prepare the next batch of work and lmk what is needed from me for it to work"
- **What the AI did:** Merged pull requests 31, 32 and 33 into main in order. Merging 31 deleted its branch, which closed 32; the AI restored the branch, reopened 32 and pointed it at main, then brought 32 and 33 up to date with main and merged each once CI passed. On branch `ai-usage-decisions-36-38`, recorded the founder's approval of entries 36, 37 and 38 and marked ADR 17 (demo sign-in) and ADR 18 (prepared demo output) as Accepted, since the founder approved the entries that proposed them. Proposed the next batch (a real Claude run behind an eval suite, onboarding from a website, research with sources, assisted publishing, a data requests inbox and a recap preview on Today) and listed what it needs from the founder.
- **Decision:** **Pending**

## 40. Live Claude for tonight's demo, with a fallback and a check run

- **Date:** 2026-12-07
- **Task given:** "i wanna use 15 dollars max i wanna practice once the demo and then do the actual demo today @6:30", then the founder chose "Real Claude, safe fallback", then "Key is in .env"
- **What the AI did:** Proposed no new features before the 18:30 demo and asked whether the demo should run on real Claude or the free prepared output; the founder chose real Claude with a fallback. On branch `demo-live-claude`: live calls now fall back to the prepared output when a call fails, is refused, gives output that does not fit, skips an idea or passes a 150 second deadline, labelled as demo output; each call logs its tokens, cost and time (ADR 18 addendum). Added 5 API tests for the fallback. Checked the key with a free model lookup without printing it. Docker Desktop did not start, so the AI ran the demo database on a Prisma dev server (`amplify-demo`) and pointed the preview launcher at it. Ran the whole loop once on the demo café: the plan, ideas and critic were good, but every draft had guardrail findings, since Claude wrote "10 at night" where the checked fact says 22:00 and numbered carousel slides. Changed the prompt, not the guardrail (`ideation@2`, `critic@2`, `production@2`), and ran the loop again: no findings. The two runs cost about $0.50 in all (each step 20 to 40 seconds). Wrote a rehearsal script in `docs/DEMO.md`. Not done: no eval suite run, since none exists yet (P2-07).
- **Decision:** **Pending**

## 41. P3-04: assisted publishing (demo scope)

- **Date:** 2026-12-07
- **Task given:** "build them now autonomously pls", after the AI listed the missing features and proposed this batch: assisted publishing, the approvals inbox, the co-founder chat, onboarding from a website, and a recap preview if time allows
- **What the AI did:** Worked in a separate worktree, one branch per feature, stacked, nothing merged. On branch `p3-04-assisted-publishing`: approved posts on the calendar and on Today get **Copy caption** (caption and hashtags to the clipboard) and **Mark as posted**, with an optional link to the live post; a posted post shows a Posted badge. New content status `posted` with who posted it and when (migration `20261207190000_assisted_publishing`), the endpoint `POST .../content/:contentId/posted` for editors and up, an audit event `content.posted`, and API and web tests. Real posting to Instagram or Facebook is not built: it needs the founder's Meta accounts and app review.
- **Decision:** **Pending**

## 42. P3-02: approvals inbox (demo scope)

- **Date:** 2026-12-07
- **Task given:** "build them now autonomously pls" (the batch described in entry 41)
- **What the AI did:** On branch `p3-02-approvals-inbox`, stacked on entry 41: the Approvals page, which was a placeholder, now lists everything waiting on a person across the workspace's brands: plans to approve, ideas to choose and drafts to approve, with how many items each holds and how many the guardrails flagged, each linking to its page; then the approved posts still to post, and the posts already posted. New endpoint `GET orgs/:orgId/approvals` for reviewers and up, with API and web tests in Arabic and English.
- **Decision:** **Pending**

## 43. P4-02: co-founder chat (demo scope)

- **Date:** 2026-12-07
- **Task given:** "build them now autonomously pls" (the batch described in entry 41)
- **What the AI did:** On branch `p4-02-cofounder-chat`, stacked on entry 42: the **Message your co-founder** box at the bottom of every page now answers. Claude answers the latest question from the brand brain and the brand's own plan, last two cycles, posts and waiting decisions, in the language of the question, and links to the page that holds more. Each answer passes a guardrail before anyone sees it: the brand's banned phrases, and any number that is not in the facts or the workspace data. Without a key, or when a call fails or passes 60 seconds, a prepared answer counted from the data stands in, labelled Demo. Nothing is stored; the page keeps the conversation. New prompt `cofounder@2`, a `chat` step in the model config, and tests in the agents package, the API and the web app. Checked live: an Arabic question got a warm Jordanian answer with no findings, and an English question about followers got a plain "there are no analytics yet" instead of a made up number; the first check run caught Arabic digits for numbers the data writes in Western digits, so the prompt now asks for the same digits. About $0.03 in all.
- **Decision:** **Pending**

## 44. P1-06: fill the brand brain from the business's website (demo scope)

- **Date:** 2026-12-07
- **Task given:** "build them now autonomously pls" (the batch described in entry 41)
- **What the AI did:** On branch `p1-06-onboarding-from-website`, stacked on entry 43: a **From website** tab on the Brand brain page for editors and up. Claude reads the business's own site with the web fetch tool, limited to that domain, and proposes facts, each with the page it came from, up to four audiences with their dialect, and a note on the voice. A guardrail flags a fact whose page is on another site and a dialect of another language; flagged items start unticked. Nothing is saved until a person ticks what is right; facts are then added unconfirmed with the page as their source, so they show as questions until someone confirms them. When the site cannot be read, or nothing is found, the page says so; there is no prepared stand-in, because facts about a real business cannot be made up. Added the web fetch tool to the model config and tool support to the Claude client, endpoints `POST .../onboarding/read` and `POST .../onboarding/accept`, a way for API tests to replace an agent, and tests in the agents package, the API and the web app. Checked live on two public sites: one blocked automated reading, and Claude returned nothing rather than guessing; the other gave 15 facts, each from a page of the site, with no findings. The first run joined values with dashes and picked slogans as facts, so the prompt was changed (`onboarding@2`) and run again. About $0.35 for the three runs; each takes 30 to 55 seconds. Also updated `docs/DEMO.md` for the new features.
- **Decision:** **Pending**

