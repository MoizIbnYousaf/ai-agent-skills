---
name: recap
description: "Recap in plain language what a piece of work got us and what still needs doing: a branch or worktree, this session, the subagents, or what landed in this repo. Use for \"recap\", \"what did we do\", \"what were we working on\", \"what did the agents do\", \"what changed\", \"what landed\", \"what did I miss\" in a repo, \"3-sentence summary\", \"anything I need to do to deploy this\", or a summary right before committing, merging, closing the laptop or handing off. Not for missed mail, meetings or chat, and not a code review."
---

# Recap

Answer two questions, whatever the scope: **what did this work get us, and what still has to happen?**

The user has lost the thread. Many worktrees, a long session, agents running in panes, a week away from the repo. They need the memory back in about ten seconds. Long agent sessions leave behind a wall of completed tasks and success criteria. Your job is to throw that away and say what it means.

They do not want the diff read back to them, or the transcript, or the agent output. They can read those.

## Pick the scope first

| Scope | The question it answers | Triggered by |
| --- | --- | --- |
| **branch** | What does the work in this worktree get us, and what does shipping it require? | bare `/recap` inside a repo with changes; "this worktree", "this branch", "before I merge" |
| **session** | What came out of this conversation, and what did we leave open? | "recap the session", "what did we do today", "I'm about to close this" |
| **agents** | What did the subagents come back with, and what needs me? | "what are the agents doing", "all subagents", "the fleet", "did codex finish" |
| **changes** | What landed recently, and does any of it affect me? | "latest changes", "what changed", "what did I miss", after a pull or after time away |

If the user names a scope, use it. If not: **branch** when you are in a repo that has changes against its base, **session** otherwise. Say which scope you picked in the header line so a wrong guess costs one word to correct, and if two scopes are genuinely live say so in a single clause rather than doing both.

## The rule that carries every recap

Every sentence must survive being read out loud to someone who has never seen the code.

A sentence fails if it contains a file name, a function, a class, a table, an endpoint, a library, a framework, a line count, a file count, or the words *refactor*, *implement*, *wire up*, *migrate*, *scaffold*, or *abstraction*. Rewrite it as something a person can now do.

For each cluster of work, ask: **who can now do what they could not do before?**

If the honest answer is "nobody yet", say that plainly. Infrastructure phases are real and normal. Inventing value for a plumbing phase is the worst failure mode here, worse than being boring, because the user makes decisions off this summary. Name the foundation, then name the thing it leads to.

This plain-language rule governs the summary sentences only. Everything under a **needs** or **to ship** heading is the opposite: exact and technical, because the user is going to copy names straight out of it.

Read-only in every scope. Change nothing, commit nothing, run nothing but reads.

---

## Scope: branch

The common case, because that is where work sits unnamed and half remembered. Works the same on an ordinary branch checkout as in a worktree.

```bash
git rev-parse --show-toplevel && git branch --show-current
git status --short
git log --oneline "$BASE"..HEAD
git diff --stat "$(git merge-base HEAD "$BASE")"
```

`$BASE` is `origin/HEAD` if it resolves, otherwise `main`, otherwise `master`.

The user runs this right before committing, so most of the work is usually **uncommitted**. `git diff` against the merge base covers staged and unstaged changes; `git status --short` catches untracked files. Missing either one means summarizing the wrong state.

Sources of meaning, in order of value:

1. **Planning docs the work was driven from**, if the repo has them: a progress or implementation file under `docs/`, a spec, a plan, a linked ticket, an ADR. These carry the phase title, the rationale, and the session log, which makes them the fastest path to intent. Use the part that matches the changes in front of you, not the whole feature.
2. **The branch name and commit subjects.** Compressed intent, usually honest.
3. **The user-facing surfaces inside the diff**: UI copy and templates, pages and routes, emails and notifications, plan and pricing logic, onboarding steps, feature flags, CHANGELOG or README lines.
4. **This session's conversation**, if the work happened here.

Tests, config, build tooling, and internal cleanup tell you the shape of the work, not its value. Do not build the summary out of them.

If the diff is very large (more than a couple thousand lines), do not read all of it. Read the planning docs and the user-facing surfaces, and let the file list carry the rest. If you can delegate to a subagent, hand off exactly that reading and keep the answer short. Either way this stays cheap: it is a last step, not an investigation.

Output: identifying line, three sentences, then the ship list.

```
**<repo> / <branch>**  ·  <phase or feature name>   ← only when a planning doc names one

<Sentence 1: what is now possible that was not before, as the customer experiences it.>
<Sentence 2: why that matters, the problem it removes or the cost it kills.>
<Sentence 3: where it leaves us, what it unlocks next, or what is still missing before customers see it.>

**To ship:**
- Before deploy: <exact action, exact name>
- After deploy: <exact action, exact name>
```

If there are no changes against the base, say so in one line and offer `git worktree list` so the user can point at the one they meant. Do not pad.

### The ship list

The three sentences say why the work matters. This says what stands between the merge button and the thing actually working in production. What breaks a deploy is almost never the code, it is a value that only ever existed on the user's laptop, or a task nobody remembered to run.

If the branch adds or edits an ops or setup doc (`docs/ops/*`, a runbook, a deploy section in a README), read it first. It usually states the deploy steps outright, and it is more reliable than anything you infer from the diff.

Two cheap scans find nearly all of the rest:

```bash
git diff --name-only "$(git merge-base HEAD "$BASE")" \
  | grep -Ei "migrate|\.rake$|schedule|cron|wrangler|procfile|\.env|docker-compose|sidekiq|solid_queue|deploy"

git diff "$(git merge-base HEAD "$BASE")" | grep -E "^\+" \
  | grep -E "ENV\[|ENV\.fetch|process\.env|import\.meta\.env|Deno\.env|credentials\."
```

| Signal in the diff | What to surface |
| --- | --- |
| New environment variable or secret references | Each one by exact name, and where it has to be set. If the name is referenced in code but the diff does not add it to `.env.example`, say so. That is the one that bites. |
| New migration files, or a changed schema | Migrations to run. If one backfills rows rather than changing structure, call it out on its own line; it is slow and it touches data. |
| A new rake task, script, or CLI command added in this branch | The exact command, and whether it runs once after deploy or on a schedule. |
| A new job class, queue name, or cron entry | The queue or schedule that has to exist in production, not only in the config file. |
| A new webhook route, third party client, OAuth scope, bucket, or binding | The setup that happens outside the repo. Name the vendor and the exact thing to add. DNS records like MX, SPF, and DKIM belong here. |
| Feature flag or plan gating | The flag to flip, and who can see the feature before it is flipped. |
| A new dependency needing a build step, native library, or runtime bump | The install or version requirement. |
| Code that reads a column added in this same branch | Deploy order: migrate first, or the first request after deploy errors. |

Split into **before deploy** and **after deploy** when both exist. Getting that order backwards is the usual way a deploy half works.

Only list items with direct evidence. A speculative item like "you may want to clear the cache" is worse than an empty list, because it teaches the user to skim past the real ones. If there is genuinely nothing, one line: "Nothing to set up. Merge and deploy." Drop the heading entirely when there is nothing to do, and drop the before or after label when only one applies.

---

## Scope: session

What came out of this conversation, and what state it leaves things in. Usually asked at the end of a long session, before closing the laptop, or before handing off to another agent.

The evidence is the conversation, plus `git status` in whatever repos got touched, plus anything still running.

**The failure mode here is narrating the transcript.** "First we looked at X, then we tried Y, then that didn't work, so we..." is the wrong answer even when every word is true. Cluster the session into outcomes and report the outcomes. The path only matters where it changed a decision.

Three things carry a session recap, in this order:

1. **What now exists that did not exist at the start.** Files, decisions, a working thing. Same plain-language rule.
2. **What we decided, and what it rules out.** Decisions are the part that evaporates fastest and costs most to rebuild. Include the ones where the user said no, and why, because a future agent will otherwise re-propose them.
3. **What is open.** Unfinished work, questions you asked that never got answered, things left running, anything you assumed rather than confirmed. This is the highest value part. The reason someone asks for a session recap is that they are about to lose the context.

```
**Session**  ·  <what it was about, five words>

<Two or three sentences: what came out of it, in outcomes.>

**Decided:** <only when real decisions were made, one line each>
**Left open:** <unfinished work, unanswered questions, running jobs, stated assumptions>
```

Drop `Decided` when nothing was really decided. Never drop `Left open` if anything is genuinely open. If the session produced nothing durable, say that in one line. Sessions that went nowhere are normal and worth knowing about.

---

## Scope: agents

One screen that says who is done, who is stuck, and who needs the user. Asked when several agents have been running and the user has lost track.

Gather from whichever of these are live:

- **Harness subagents**: the task tools (`TaskList`, then `TaskGet` or `TaskOutput` on anything not obviously finished). Do not re-read output you already have in context.
- **Terminal panes**: list them with the terminal's own command (such as `tmux list-panes -a`), then capture the ones that matter. Read the tail, not the whole scrollback.
- **Background jobs** started in this session, and their exit status.

**An agent saying it is done is a claim, not evidence.** Agents routinely report success on work that did not land. Where a claim is cheap to check, check it, and separate what you verified from what was merely reported. Where you did not check, say "reported" rather than laundering it into fact. This is the one place where a recap that trusts its sources is worse than no recap, because the user is deciding what to stop babysitting.

Do not paste agent output back. Translate each one the same way as any other work: what did it get us.

```
**Agents**  ·  <n> running, <n> done, <n> need you

- **<name>** — <what it was for, plain>. <Done and verified | Done, reported only | Stuck on X | Still going, on step N>.
- ...

**Needs you:** <the specific decision or unblock, per agent. Omit the heading when nothing does.>
```

Order by what needs the user first, longest running last. If one agent produced something substantial, give it its three sentences underneath and keep the rest to a line each. If nothing is running, say so in one line rather than reconstructing history.

---

## Scope: changes

What landed recently, and whether any of it affects what the user is doing. Asked after a pull, after time away, or when someone else's work has been landing alongside theirs.

```bash
git log --oneline --no-merges "$SINCE"
git log --merges --oneline "$SINCE"
git diff --stat "$SINCE"
```

`$SINCE` is whatever window the user named. If they named none, use the last day, and **state the window in the header** so an unhelpful default costs one word to correct. `@{1.day.ago}`, the last tag, or the last commit the user themselves authored are all reasonable anchors; pick one and name it.

This scope differs from **branch** in who did the work. It is usually other people, other sessions, other agents, which makes the useful summary *what you need to know*, not *what got built*. Sort by whether it touches the user: anything that changes an interface they are building against, a config they have locally, or a behaviour they depend on comes first. Pure internal work gets one line at the end or none.

```
**Changes**  ·  <repo>, <the window, stated plainly>

<Two or three sentences on what landed, in outcomes.>

**Affects you:** <interface changes, new required config, behaviour changes. Omit when genuinely nothing does.>
```

If any of it is unshipped and the user is about to deploy, the branch scope's ship list applies here too. If nothing landed in the window, say so and name the window rather than widening it silently.

---

## Voice

Plain words. No em-dashes. No *seamless*, *robust*, *leverage*, *streamline*, *powerful*, *comprehensive*. No "not just X, it's Y". No hype.

Do not oversell a small change. "This is a polish pass on the checkout error states so people stop bouncing at the last step" is a better answer than a fake epic. The user trusts this summary precisely because it stays proportional.

Only claim what the evidence supports. If part of the work resists translation into value, say which part you could not place rather than filling the gap with something plausible. A recap that quietly invents a benefit is worse than no recap.

## What this is not

- Not a progress report. Those track tasks. This translates them.
- Not a lessons-learned pass. Do not write anything back into project docs or agent instruction files.
- Not a code review, a bug hunt, or a completeness check. Do not run tests, do not flag code quality, do not suggest improvements. A ship list is operational setup that lives outside the diff, which is a different thing from whether the code is any good.
- Not a transcript, a changelog, or agent output relayed. Every scope translates, none of them replay.
- Not customer-facing release notes, though the user may well paste it somewhere. Write it for them, not for an audience.

## Examples

**Branch, infrastructure phase.**

Bad: "Added a BillingEvent model, a Stripe webhook controller, and 14 specs covering event deduplication and replay."

Good: "Nothing changes for customers in this one yet. It makes payment events from Stripe land reliably, which is what was making a handful of subscription upgrades fail silently every week. The next phase turns this into the self-serve plan switcher, which is the part customers will actually see."

> **To ship:**
> - Before deploy: set `STRIPE_WEBHOOK_SECRET` in production. It is read in code but was never added to `.env.example`.
> - Before deploy: run migrations, one new table.
> - After deploy: add the endpoint URL in the Stripe dashboard under Developers, Webhooks. Nothing arrives until that exists.

**Branch, product phase.**

Bad: "Implemented ExportJob with background processing, added a CSV serializer, and a download endpoint with signed URLs."

Good: "Customers can pull their full listing history into a spreadsheet themselves now, instead of emailing support for it. That request came almost entirely from the agency accounts, and it was costing a few support hours a week. It also removes the last reason anyone has to ask us for their own data."

**Session.**

Bad: "We started by looking at the auth flow, then you asked about rate limits, then we tried the middleware approach which didn't work, then we settled on doing it in the handler."

Good: "Sign-in now survives a dropped connection instead of dumping people back to the login screen. We ruled out doing it in middleware because it would have run on every static asset too. The retry limit is still hardcoded at three and you said you wanted that configurable, which is the next thing."

**Agents.**

Bad: "Agent 1 completed successfully. Agent 2 completed successfully. Agent 3 is running."

Good:
> - **codex-checkout** — rebuilding the payment step. Done, reported only. It says the tests pass, I have not run them.
> - **docs-sweep** — updating the runbooks. Stuck, it is waiting on a decision about whether the old deploy path stays documented.
> - **map-import** — loading the new region data. Still going, about halfway.
>
> **Needs you:** docs-sweep, whether to keep the old deploy path in the docs.
