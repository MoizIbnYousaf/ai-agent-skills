---
name: project-goals
description: Define or review a project's priorities, measurable outcomes, baselines and release gates. Use when choosing what to improve, tracking progress across releases, or revisiting a goal after evidence changes.
license: MIT
metadata:
  author: MoizIbnYousaf
---

# Project goals

Use existing project instructions and the actual current baseline. Keep a small durable goal ledger in the project, separate from a single task plan.

1. Identify users and the outcome that matters. Rank at most five goals by impact; distinguish hard invariants from optimizations.
2. For each goal record a metric or observable behavior, baseline, target, measurement method, scope, owner and decision date. A missing baseline is unknown, not zero.
3. Specify what would disprove success. Test a synthetic failure and an empty-work case; ensure a passing check means useful behavior actually occurred.
4. Prefer a reproducible experiment for choices that evidence can settle; reserve irreversible product and preference decisions for the user.
5. Re-measure using the same inputs and environment. Report build/commit, measurement uncertainty and regressions; separate verified gains from targets.
6. Update the ledger only with evidence, explain changed priorities, preserve past decisions and propose the next smallest useful step.

Do not invent metrics or claim a passing simulation proves a live release. For a single task, define the completion witness and stop condition before starting.
