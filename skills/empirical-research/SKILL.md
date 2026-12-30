---
name: empirical-research
description: "Vet whether a new ask, feature, tool or architectural idea is worth doing in an existing project, using primary sources and a falsifying prototype. Checks it against project principles and goals, then returns adopt, reshape, defer or reject with evidence. For doc lookup alone use `research`; for broad surveys use `deep-research`; to settle open choices with the user use `grilling`; for UI feel use `prototype`."
---

> Adapted from `ychampion/ystack` (MIT). The idea and the name come from a post by Lauren Tan. See [LICENSE](LICENSE).

Keep the user's unrelated edits as they are, and ask before you touch an external system.

# Empirical Research

Put every new ask through one empirical funnel: verify facts at **primary sources**, check what
the project already decided, build a **falsifying prototype** to attack the riskiest assumption,
deliver a verdict, and compound exposed gaps back into mechanical gates, principles, and goals.

## 1. Frame the problem and falsifiable claim

When an ask arrives as a solution ("add Redis", "switch to X"), trace back to the underlying
problem and confirm the problem exists in this repository before testing the solution. Write two
lines: a falsifiable **Claim** and the **Decision** it settles. Ask the user only when two
plausible readings require different experiments.

**Done when:** One falsifiable claim and its decision are written down.

## 2. Audit alignment against principles, goals, prior art, and skills

Read the repo's canonical principles and goals (`.agents/skills/design-principles/SKILL.md` or
`docs/PRINCIPLES.md`, and `.agents/skills/project-goals/SKILL.md` or `docs/GOALS.md`; fall back
to `VISION.md`, `PROJECT.md`, and `AGENTS.md`). Search code, `git log` (full messages for reverts
and rejected approaches), prior `docs/research/` notes, closed PRs via `gh`, and installed project
skills when the ask touches agent workflows.

Record three compact items:

- **Principles:** applicable `P#` across Tradeoffs, Defaults, and Hard invariants (`supports`,
  `conflicts`, or `silent`) plus any `Not for` boundary.
- **Goals, priority order, and guards:** target `G#`, its rank in priority order, and any
  verification bar or guard (`A`, `B`, ...) at risk. Moving zero goals is a real finding.
- **Prior art:** existing code, skill, or prior rejection with exact paths or commits.

When principles or goals are missing, infer the 2 to 3 decisive ones from the repo, tag them
`inferred`, and offer to write them down in the
repository at the end.

**Early exit:** If an agreed principle or hard invariant rules out the ask (and the user is not
revisiting it), or a prior study's facts still hold verbatim, jump directly to Step 5.

**Done when:** Alignment, goal impact, and prior art are recorded with exact paths or SHAs.

## 3. Pre-register thresholds and the falsifying prototype

Read [references/research-note-template.md](references/research-note-template.md) and create the
research note *before* running anything (where the repo keeps research notes, else
`docs/research/<YYYY-MM-DD>-<slug>.md`). Lock `Adopt if`, `Reshape if`, `Reject if`, `Defer if`,
and the **Falsifying prototype** command + zero-work check + time box (default 30 min).

Target the **riskiest load-bearing unknown**, designed to disprove the idea rather than demo the
happy path. Use real project fixtures and existing measurement commands whenever available.

**Done when:** The note exists with locked thresholds and test command before execution starts.

## 4. Run the empirical check

- **Primary sources only:** Verify non-runnable facts directly at source code, specs, official
  docs, runtime traces, or issues, cited with exact paths or URLs.
- **Isolate all spikes:** Run the falsifying prototype in a scratch copy or temporary
  `git worktree`, leaving the user's working tree untouched.
- **Interleaved ABBA + zero-work guard:** For latency, throughput, counter, or RAM claims, run
  baseline (`A`) and candidate (`B`) interleaved (`A, B, B, A`, >=2 full pairs per
  [benchmark-checklist](../benchmark-checklist/SKILL.md)) on the same input and machine. Confirm the candidate executed the full
  work (zero silent skips) and diff raw outputs line by line. A delta inside the spread is zero.
- **Attack promising results:** Feed the hardest realistic edge case (largest input, empty state,
  branch switch, concurrent write, error path) and verify the test can fail.
- **Own tuning and better finds:** Re-run every check after any tweak and label it tuned on this
  fixture. If you discover a simpler, higher-leverage fix along the way, pre-register its own
  bars, test it, and test the original ask *on top of* that better fix.
- **Independent review on high-stakes `Adopt`:** For expensive or hard-to-reverse bets, spawn a
  fresh independent subagent (no self-review) to audit the raw
  evidence and try to break the prototype.
- **Boundaries and time box:** Confirm first before touching paid APIs, production, real user
  data, or external side effects. Stop at the time box and report proven vs open facts.

Tag every evidence item `measured` (command + raw output + zero-work proof), `read` (primary path
or URL), or `inferred` (never sufficient to decide alone).

**Done when:** Every threshold has labeled evidence or the time box expires.

## 5. Deliver verdict, preserve artifacts, and close the loop

Format the chat verdict and finish the research note per
[references/research-note-template.md](references/research-note-template.md). Save any recommended
patch or measurement script beside the note, delete the scratch copy/worktree cleanly, and leave
files uncommitted unless asked.

Close the loop in order:

1. **Autonomy gate:** Proceed with implementation only when the verdict is `Adopt`, its decision
   class appears under `Agents may decide alone`, and the user asked to build; for `Ask first`,
   present the required proof and wait; otherwise recommend and wait.
2. **Shift left first:** Propose enforcing any newly discovered invariant or failure mode in code,
   types, tests, or a pre-merge gate before adding prose.
3. **Compound principles and goals (A/B-gated):** Name any exposed principle gap, contradiction,
   or missing subsystem goal/verification bar with a concrete 1 to 2 line edit proposal. Keep
   agreed files unchanged until confirmed, and gate principles edits with a blinded A/B eval
  .

## Discipline rules

- Changing thresholds after seeing results requires a fresh test and an explicit note.
- Underpowered tests conclude `Defer`, while small-sample `Adopt` calls name their exact limits.
- Authority, hype, or competitor parity is a reason to test an idea, never evidence to adopt it.
