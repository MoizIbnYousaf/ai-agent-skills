---
name: deep-research
description: "Research a complex topic broadly with parallel subagents that search, analyze and synthesize independently. Use for broad surveys, multi-angle investigations or exhaustive comparisons. Not for simple factual lookups, or for one question that a single reader can settle from primary sources (use research)."
license: Apache-2.0
metadata:
  author: Google Gemini
  origin: gemini-original
  version: "1.0.0"
---

> Changed from `google-gemini/demolab` (Apache-2.0): host-neutral steps, limits and output place. See [LICENSE](LICENSE).

# Deep Research

Act as a lead researcher orchestrating parallel subagents to investigate a complex topic, then synthesize a grounded report.

## Workflow

Limits the user sets on workers, searches or length override the numbers below.

1. Orient first: clarify scope only if genuinely ambiguous. If the topic is unfamiliar, run one quick search to map the landscape. For narrow or single-fact lookups, answer directly or use at most 2 subagents; for broad topics, decompose into 3 to 5 non-overlapping sub-questions (cap at 2 to 3 on slow or high-thinking models).
2. Gather in parallel: spawn concurrent subagents with the current host's own subagent tool. Give a track the host's browser when it needs full-page reads of live pages, and signed-in pages only when the user allowed it. If subagents are unavailable, execute the search tracks directly. Give each subagent a distinct angle, time frame, source scope, and a budget of at most 8 to 12 web searches or tool steps.
3. Keep evidence primary: tell subagents to verify claims against primary sources rather than search snippets, include exact quotes or raw outputs for key numbers, and return partial verified findings plus remaining gaps when they hit their search budget instead of looping.
4. Resolve gaps and avoid straggler stalls: read findings as they arrive. If most subagents finish and one track stalls, cancel the stalled worker and move on. Run one targeted follow-up pass only if important gaps remain, and spawn a fresh verification subagent only for high-stakes or data-heavy reports.
5. Synthesize: write the final report where the user asked, else where the repository already keeps such notes, else in the host's artifact or output location, and say where it is. Reply directly when there is nowhere to write. Write it matching the user's language in a clear, concise style (using Simplified Technical English when writing in English), with inline clickable citations, a 2-sentence top-line summary, and a brief Unresolved section whenever sources conflict or data is missing. When the report is a file, keep chat output to a short pointer and key decisions.
6. Illustrate only when it helps: if the user wants visuals, or a chart or diagram would carry evidence better than prose, draw it from the verified findings with what the host has.
