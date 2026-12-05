# Project instructions: Amplify

Read this at the start of every session and follow it without asking me to re-explain it.

## What this is

Amplify is a commercial SaaS positioned as "your marketing co-founder" for small businesses and marketing agencies. It onboards a business into a brand brain, writes a monthly strategy, runs weekly content cycles (research, ideation, critic, production) with human approval gates, publishes, and sends a daily WhatsApp recap. Nothing public or paid happens without approval unless the owner raises the autonomy level. First markets are Jordan and Egypt, in Arabic (RTL) and English.

- Product spec: [docs/PRD.md](docs/PRD.md)
- Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Decisions: [docs/ADR.md](docs/ADR.md). Add an entry when a decision is made, not afterwards.
- Plan and task IDs: [docs/ROADMAP.md](docs/ROADMAP.md). Reference task IDs (for example `P1-14`) in branches and pull requests.
- Brand: [docs/brand/BRAND.md](docs/brand/BRAND.md)
- The hand-run prototype of the core loop: [prototype/balesh-cycle-1/](prototype/balesh-cycle-1/)

## Rules

- **No em dashes or en dashes** anywhere: code comments, docs, UI copy, commit messages. Write "16 to 22".
- Modules in `packages/core` only import each other through their `index.ts` and only as the table in ARCHITECTURE section 3 allows. The boundary test enforces it.
- Every tenant-owned table has `org_id` and a row-level security policy. Every new endpoint gets a tenant isolation test.
- Every agent output passes the guardrail engine before a person sees it. Never weaken a guardrail to make a test pass; ask me.
- Agents never invent numbers, names, quotes or testimonials. Missing facts become data requests.
- Model ids and Claude API features live in one config file in `packages/agents`. Do not hardcode a model id anywhere else. Changing a model or a prompt needs an eval run.
- All UI text goes through i18n with Arabic and English; use logical CSS properties only.
- Ask before adding a runtime dependency.
- Commit or push only when I ask. Work on a branch per task.
- **Keep [AI_USAGE.md](AI_USAGE.md) current.** After every step of AI work, add an entry: date, the task quoted in my own words, what the AI did, and my decision. Leave the decision as **Pending** until I give it, then record it (Approved, Edited or Declined, with what I changed). Never fill in a decision for me. Update the summary table too, and include the log in every commit.
