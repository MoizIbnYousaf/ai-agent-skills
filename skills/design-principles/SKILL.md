---
name: design-principles
description: "Record or revisit a project's decision principles, tradeoffs, defaults and hard invariants. Use when the user explicitly wants to clarify how engineers should make recurring choices."
disable-model-invocation: true
license: MIT
author: MoizIbnYousaf
---
# Design principles

Write or apply the smallest useful set of project judgment rules. Separate hard constraints from preferences and avoid universal slogans. Keep visual taste in design guidance, vision in product direction, and measurable priorities in project goals.

1. Inspect the project's existing decisions, real failure modes, architecture, and history. Identify recurring decisions that burn time.
2. Give each recurring rule a stable ID and record its tradeoff, the observable problem it prevents, what evidence supports it, and the exception that would change it.
3. Turn measurable claims into reproducible experiments with a baseline, candidate, same inputs and an independently checkable result. Keep taste and product decisions with the accountable human.
4. Respect the project's agreed precedence and current explicit user decision. Label new rules proposed rather than accepted. Enforce mechanical invariants with a test or type where possible; avoid duplicating global instructions.
5. Review after a counterexample or a user correction. Evaluate revised judgment rules against held-out representative decisions; compare decisions with and without the rule while hiding which variant is which when feasible. Replace weak rules, don't accumulate an infinitely long checklist.

Deliver a concise numbered list and one concrete application.
