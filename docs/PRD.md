# Amplify: product requirements

Status: **draft for review**, updated 2026-12-05. Feature priorities in section 5 are the founder's.

## 1. One line

**Your marketing co-founder.** Amplify knows your business, sets the marketing plan, does the work, checks in with you every day on WhatsApp, and never publishes without your yes.

Arabic: **شريكك المؤسّس في التسويق**

## 2. Who it is for

| Persona | Who | What they need | What they pay for |
|---|---|---|---|
| **Owner-operator** | Founder or manager of a small business (5 to 50 people) with no marketing hire | Someone who owns marketing with them: a plan, the content, the posting and the follow-up, without hiring an agency | One brand, a few seats |
| **Agency lead** | Runs a small or mid-size agency with 5 to 40 client brands | A co-founder per client: faster strategy and drafts, a client approval flow, proof of what the AI did | Many brands, many seats |
| **Client reviewer** | The agency's client | Approve or comment from a link or WhatsApp, without learning a tool | No paid seat |

First market: **Jordan and Egypt**, then the wider Arabic-speaking region. Every surface works in Arabic (RTL) and English from day one.

## 3. What the co-founder positioning promises

A tool waits to be used. A co-founder:

1. **Knows the business** (the brand brain) and remembers what worked.
2. **Sets direction** (the strategist), not only content.
3. **Does the work** (content, posting, email, lead follow-up).
4. **Checks in** (the daily WhatsApp recap) and **spots opportunities** before you ask.
5. **Asks before acting** on anything public or anything that spends money. This is the line that makes a partner trustworthy, and it is the default at every autonomy level.

## 4. Lessons from the prototype

The Balesh cycle in [`prototype/balesh-cycle-1/`](../prototype/balesh-cycle-1/) is the core loop run by hand:

- **Generic AI gets the voice wrong.** Dialect, segment separation and brand voice must be first-class settings.
- **AI invents things.** Facts must come from a verified ledger; gaps become questions to the owner (`[NEEDS REAL DATA]`).
- **Trust needs a paper trail.** The disclosure log (which agent did what, from which input, what the human decided) is what lets an agency show AI work to a client.
- **Research has to be cited and dated**, or it is a guess.

## 5. Features by priority

| Priority | Feature | Why | What it is in Amplify |
|---|---|---|---|
| **P0** | Business onboarding and brand brain | Everything depends on context | Onboarding from a website URL, social handles and a short interview. Produces the brand brain: facts ledger, offers, audiences with dialect, voice, guardrails, visual identity, competitors. Grows from every approval, edit and result. |
| **P0** | AI marketing strategist | Provides direction | A monthly plan: goals and KPIs, positioning, content pillars per audience, channel mix, posting cadence, key dates. Weekly cycles execute it; a monthly review compares results with the plan. |
| **P0** | Content generation studio | Solves the content bottleneck | The cycle (research, ideation, critic, production) plus an editor for carousels, reels and TikTok scripts, static posts, LinkedIn posts and emails, with rendered slides and captions per language. |
| **P0** | Content calendar and approvals | Turns ideas into execution | Week and month calendar, approval states, client review links, comments, version history. |
| **P0** | Social publishing integrations | Eliminates manual posting | Direct publishing to Instagram, Facebook and LinkedIn, then TikTok; assisted publishing while each platform's review is pending. |
| **P0** | Daily WhatsApp recap | The co-founder checks in | One message a day (morning brief or evening wrap, the owner chooses) with yesterday's results, what needs a decision and one opportunity. Buttons open signed review links. Built from stored data only. |
| P1 | Performance analytics | Enables learning | Metrics per post, audience and pillar; monthly report; results feed back into the brand brain and the strategist. |
| P1 | Competitor intelligence | Finds opportunities | Track named competitors' public posts and positioning; weekly digest of what changed and what worked for them. |
| P1 | Lead generation | Connects marketing to sales | Bio-link landing pages and forms, Instagram DM and WhatsApp keyword capture, a simple lead inbox and pipeline, lead source per post. |
| P1 | Email marketing | Drives conversion and retention | Lists with consent, campaigns and simple sequences written in the brand voice, unsubscribe and sender authentication handled. |
| P2 | Autonomous ad management | More advanced execution | Meta (then Google and TikTok) ads drafted from winning posts; launched and adjusted inside a budget and rules the owner sets. |
| P2 | Proactive opportunity detection | Competitive advantage | Scheduled scans of trends, dates, competitor moves and the brand's own results; opportunities arrive as ready-to-approve ideas. |
| P2 | Multi-agent marketing department | Greater autonomy | Named specialist agents (strategist, content, community, ads, analyst) that hand work to each other under the owner's autonomy settings. |

### Autonomy levels (applies to every feature)

| Level | What Amplify may do alone | Default for |
|---|---|---|
| 1. Suggest | Draft and recommend; nothing goes out | Everything at signup |
| 2. Act with approval | Publish or send after an explicit yes per item | Posts, emails |
| 3. Act within rules | Act without asking inside limits the owner set (for example: reply to comments with approved templates; shift ad budget up to 20% between ad sets) | Opt-in per feature |

Spending money (ads) and anything public stays at level 2 until the owner raises it, and every action is in the disclosure log.

## 6. First sellable version

All P0 features, plus organisations, seats, roles, billing and plan limits. P1 features follow in the order analytics, lead generation, email, competitor intelligence. P2 waits until real customers' results justify autonomy.

## 7. Plans (hypothesis, to validate with 10 customer interviews)

| Plan | For | Brands | Seats | Included | Price |
|---|---|---|---|---|---|
| Solo | Owner-operator | 1 | 2 | Monthly strategy, 4 weekly cycles, daily recap | `[NEEDS REAL DATA: price test]` |
| Team | Growing business | 2 | 5 | 8 cycles, lead inbox, email (P1) | `[NEEDS REAL DATA: price test]` |
| Agency | Agencies | 10, then per brand | 10 | 40 cycles, client review, white-label reports | `[NEEDS REAL DATA: price test]` |

Usage is shown to the customer in cycles and messages; under the hood it is model tokens, web searches, renders and WhatsApp template messages. Each plan must keep a margin on a heavy month.

## 8. Success measures

- Onboarding to first approved idea: under 15 minutes.
- Human time per week of content: under 45 minutes.
- Drafts approved without edits: above 50% by a customer's third month.
- Daily recap: opened or replied to on most days by active owners.
- Zero published posts with an unsourced number.

## 9. Risks

| Risk | Mitigation |
|---|---|
| Platform access slow or refused (Meta, WhatsApp, LinkedIn, TikTok) | Assisted publishing and email recap as fallbacks; start every review in week one |
| Arabic dialect quality uneven | Dialect evals with native-speaker graders before launch |
| AI and messaging cost eats the margin | Cost ledger per step, caching, batch processing, plan limits |
| Autonomy causes a public mistake or wasted ad spend | Autonomy levels, hard budget caps, disclosure log, one-click pause |
| Name clash with AWS Amplify | Trademark search before spending on the brand |
| Customer data or tokens leak | Row-level security, encrypted tokens, audit log |
