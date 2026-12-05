<!--
Title: start with the task ID from docs/ROADMAP.md, for example "P1-14: facts ledger expiry".
Branch: the task ID and a few words, for example "p1-14-facts-ledger-expiry".
One task per pull request.
-->

## Task

**ID:** <!-- for example P1-14 -->
**Done when** (copied from the roadmap): <!-- the task's "Done when" column -->

## What changed and why

<!-- What a reviewer needs to know. Link any decision record (docs/ADR.md) this adds or follows. -->

## How it was verified

<!-- Tests added, commands run, what you checked by hand. For UI, screenshots in Arabic (right to left) and English. -->

## Checklist

CI checks format, lint, the dash rule, types, tests, module boundaries and the build. These need a person:

- [ ] Meets the task's "Done when" in the roadmap
- [ ] New tenant-owned tables have `org_id` and a row-level security policy
- [ ] New endpoints have a tenant isolation test (another organisation gets 404)
- [ ] Agent output still passes the guardrail engine; no guardrail was weakened
- [ ] No invented numbers, names, quotes or testimonials; missing facts become data requests
- [ ] Model ids only in the `packages/agents` config; a model or prompt change has an eval run (link it)
- [ ] All UI text in Arabic and English through i18n; logical CSS properties only
- [ ] No new runtime dependency, or the founder approved it (say which)
- [ ] `AI_USAGE.md` has an entry for this step
- [ ] Docs updated (architecture, decision record, roadmap, README) where this changes them

Items that do not apply: tick them and add "n/a".
