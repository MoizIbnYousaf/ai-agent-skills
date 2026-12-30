# Retired blocks

Blocks leave the library only through this file, with a date and a reason, so they
can come back when a model drifts that way again. Numbers are never reused.

## Changed 2026-12-21 (library 5.1.0, the rest of the Opus 5.6 article)

Nothing retired. Blocks 29, 30, 33 and 34 have additions from the published article. No
text that was there was withdrawn. The skill gained the FOLLOW-UP form.

## Changed 2026-12-21 (library 5.0.0, Claude Opus 5.6)

Nothing retired. Anthropic had rewritten parts of the Fable 5.2 guide since the
November snapshot, so four blocks follow the current page.

- **8.** The finding that a new tool description cut delegation by about a third on short
  tasks is gone from the page. The current one says a longer description focused on cost
  roughly halved the number of subagents at `high` effort.
- **10** and **25.** The page keeps the advice on old notes, named exceptions and steps
  that need no approval, and no longer gives the retry and approval rates. The library
  dropped those rates too.
- **26.** The ownership sentence has new wording. Merged code rose from about half of
  tries to about 75 percent of runs, extra output tokens from about 1.5 times to 70 to 80
  percent more, and the effect despite a scope rule from about a third to more than half.

## Retired 2026-12-11 (library 4.0.0, GPT-6.3 Astra)

OpenAI replaced the earlier Astra prompting sections. Absence from the new
guide establishes no tendency in either direction. The old prescriptions
therefore leave the active model profile.

| Number | Previous purpose | What replaces it |
| --- | --- | --- |
| 2c | Limit repeated verification on Astra | Preserve the checks that prove the requested result, including repeat counts (2, 23). |
| 3b | Force a paragraph preference on Astra | Preserve required presentation and evaluate broad defaults separately (22). |
| 3c | Apply a list of banned words on Astra | Use the audience and the actual output contract (13, 28). |

The Fable guidance from 3b and 3c remains in 13 and 22.

### Superseded wording on 2026-12-11

- **7c** keeps its completion role. The new variant separates a change of method
  from a change to the promised result. The earlier assumptions about requests
  phrased as questions and unsolicited warnings are retired.
- **8** retains the Fable cost and briefing guidance. The Astra-specific push
  for more delegation is retired.
- **15** gains a separate Astra example for visible progress.
- **19** remains a local convention for shared instruction files.
- **22** adds controlled removal of broad instructions and preserves the
  application's required output, code and design constraints.

## Retired 2026-11-10 (library 3.0.0, Fable 5.1 guide replaced by the Fable 5.2 guide)

Anthropic's Fable 5.2 guide covers a different set of behaviors than the 5.1 guide
did, and it warns that instructions written for earlier models can raise cost, cause
side effects, or stop having an effect. The Claude API migration reference that
ships with Claude Code says the 5.2 prompting advice replaces the 5.1 advice. Every
block below rested only on the 5.1 guide.

| # | Block | Source section in the 5.1 snapshot | Reason |
|---|---|---|---|
| 2b | Keep changes and tests to what the task asks for | "Keep changes and tests to what the task asks for" | The drift flipped. Fable 5.2 adds to the existing structure and reports nearby problems instead of fixing them unless told the code is its own (block 26). One sentence about follow-ups moved into block 2. |
| 7b | Delivering work | "Finish the whole task", second text | Replaced by the 5.2 finishing text in block 7, which carries "do the work that doesn't depend on the answer". Scope restraint is Fable 5.2's default. |
| 10b | What a handoff summary must preserve | "Tell the model what to preserve in compaction summaries" | Not in the 5.2 guide. Server-side compaction already does this; block 13 covers handoffs a person reads. |
| 16 | Batch independent tool calls | "Batch independent tool calls in agent loops" | Not in the 5.2 guide. |
| 17 | Targeted edits over rewrites | "Prefer targeted edits over whole-file rewrites" | Not in the 5.2 guide. |
| 18 | Long deliverable at high effort | "Leave room for long outputs at xhigh and max effort" | Not in the 5.2 guide, and it writes a token limit into the prompt, which the 5.2 guide says changes how much the model spends. |
| 20 | Search before answering from memory | "Search triggering at low effort" | Not in the 5.2 guide. Block 24 already makes a research receiver search each name as written. |
| 21 | One worked example beats a rule | "Quoting retrieved sources" | Not in the 5.2 guide. Its one case, unmarked quotation, is handled in block 24. |

## Superseded wording (number kept, text replaced)

- **2026-11-10, block 7.** Was the 5.1 autonomous block ("You are operating
  autonomously…", four paragraphs, opening sentence kept verbatim). Now the 5.2
  "Finishing work" text, which separates ordinary obstacles from deliberate
  blockers. The old fourth paragraph, an evidence check before state-changing
  commands, was a standing caution of the kind block 25 now tells authors to scope.
- **2026-11-10, block 13.** Was a house paragraph on re-grounding the final message.
  Now the 5.2 "Communicating clearly" text.
- **2026-11-10, block 15.** The "strip 'hold all findings'" step moved to block 22.
  The note about tool output the user cannot see was 5.1 guidance and is gone. The
  one-line form and the harness notes are new.
- **2026-11-10, blocks 3b and 3c, Fable side.** Were the 5.1 "say when lists help"
  rule and the mannered-prose definition. Fable 5.2 follows style rules closely, so
  both sides now point at block 13 and warn against hard limits.
- **2026-11-10, block 8.** Was one text with two pushes ("delegate whenever…" for
  Astra, "keep working while they run" for Fable 5.1). Now a fork: Fable 5.2 gets
  cost, when, and how to brief; Astra keeps the push.
- **2026-11-10, blocks 9, 10, 12, 19, 22.** Same drifts, edited for the 5.2 findings
  on delegation cost, cautions that pile up, token budgets and rules applied as
  written.
- **Fable 5 era (library v1, 2026-06).** Block 3 was written against "dense
  arrow-chain shorthand" and the era's over-formatting in chat. Block 3's
  outcome-first core is unchanged.
