---
name: design-principles
description: "Record or revisit a project's decision principles, tradeoffs, defaults and hard invariants. Use when the user explicitly wants to clarify how engineers should make recurring choices."
disable-model-invocation: true
license: MIT
---
# Design principles

Write the smallest useful set of project judgment rules. Separate hard constraints from preferences and avoid universal slogans.

1. Inspect the project's existing decisions, real failure modes, architecture, and history. Identify recurring decisions that burn time.
2. For each rule record its tradeoff, the observable problem it prevents, what evidence supports it, and the exception that would change it.
3. Turn measurable claims into reproducible experiments with a baseline, candidate, same inputs and an independently checkable result. Keep taste and product decisions with the accountable human.
4. Put the rules where the team already looks for project guidance. Avoid duplicating global instructions; use cross-references to existing design and goal docs.
5. Review after a counterexample or a user correction. Replace weak rules, don't accumulate an infinitely long checklist.

Deliver a concise numbered list and one concrete application.
