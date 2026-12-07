# Running the live demo

How to run the demo of the core loop with real Claude output (ADR 18 and its addendum). One full run costs about $0.25 and each agent step takes 20 to 70 seconds. If a call fails or takes longer than 150 seconds, the app uses the prepared output for that step and labels it "Demo".

## Before you start (about 10 minutes before)

Run each command in PowerShell from the repository folder.

1. Stop any other copy of the app: press Ctrl+C in any terminal that runs `npm run dev` or `npm run demo`.
2. Check the demo database is running. In `packages/db`, run `npx prisma dev ls`: `amplify-demo` should say `running`. If it says stopped, run `npx prisma dev start amplify-demo` there. Its address is in that list; it is `localhost:51217` today.
3. Point this terminal at the demo database:
   `$env:DATABASE_URL = "postgres://postgres:postgres@localhost:51217/template1?sslmode=disable"`
4. Bring the demo database up to date and start from fresh demo data: `npm run db:migrate`, then `npm run db:seed`. The migration is needed once, after switching to the branch with the new features.
5. Start the app: `npm run demo`, and wait for "Nest application successfully started".
6. Open http://localhost:5173 and choose **Agency owner**.

Docker is not needed for this. The Claude key is read from `.env`.

## The story to show (about 10 minutes)

1. **Today**: the first screen. "This is what the owner sees each morning: what needs a decision, and what goes out this week." It is empty for now.
2. **Brand brain**, Example café: the facts, audiences (students nearby, visitors from Egypt), voice and banned phrases. "Every agent reads this. Nothing outside it gets invented."
3. **Strategy**: click **Write the plan**. It takes about 40 seconds. While it writes: "The strategist reads the brand brain and writes next month's plan: goals, content pillars per audience, the channel mix, key dates with sources." Then point out:
   - targets are empty and became questions: "it never makes up a number";
   - the guardrail result above the plan.
   Click **Approve the plan**.
4. **Cycles**: click **Start next week's cycle**. It takes about 60 seconds: ideas, then a separate critic that reviews them. Point out:
   - each idea is for one audience, in its dialect (Jordanian for the students, Egyptian for the visitors);
   - the critic's score, strengths and risks, and its picks;
   - data requests where a fact is missing.
   This is gate 1: click **Approve 4 ideas and write drafts**. It takes 20 to 40 seconds.
5. **Review the drafts** (gate 2): captions, hashtags and slides, each checked by the guardrails. Edit one caption live to show the owner stays in control, then approve the drafts. "Nothing goes out without this approval."
6. **Calendar**: the approved posts spread across the week.
7. **Today** again: the posts for the next seven days. On a post, click **Copy caption** ("you paste it into Instagram yourself"), then **Mark as posted**.
8. **Approvals**: one inbox for everything waiting on a person, across brands, then the posts still to post and the ones already posted.
9. **The co-founder chat** at the bottom: ask "وين صرنا هالأسبوع؟" or "How many followers did we gain?". It answers from the brand's own data in about 5 seconds, links to the page, and says plainly when it does not know: "it never makes up a number".
10. Optional, **Brand brain**, tab **From website**: type a business's website and click **Read the website**. It takes 30 to 60 seconds and costs about $0.15. Each fact shows the page it came from; tick some and add them, then show them as questions on the Facts tab. Some sites block automated reading; then it says so instead of guessing. Try the site you plan to use during practice.

To show English, switch the language on the sign-in page or in the app; the café writes in Arabic because its audiences do.

## Good to know

- Posting to Instagram or Facebook directly, WhatsApp recaps and billing are not built: they need the business's own accounts. Copy caption and Mark as posted stand in for posting.
- The plan is written for **next month**, and the cycle is for **next week**, which still uses that plan. If asked: "in the product, each week's cycle follows the plan for its month."

## If something goes wrong

- **A step shows a "Demo" label**: Claude's call failed or took too long, so the prepared output stood in. Say so plainly: "this is the offline fallback; the live version writes it from scratch." Carry on.
- **A page says it cannot reach the server**: the API is still starting. Wait a few seconds and reload.
- **Start again from the beginning**: stop the app (Ctrl+C), run `npm run db:seed` in the same terminal, then `npm run demo`.

## Cost

About $0.06 for the plan, $0.11 for ideas and critic, and $0.05 for the drafts: about $0.25 a run. A chat answer costs about $0.01, and reading a website about $0.15. The API log prints the cost of each call (lines starting `[AgentRuns]`).
