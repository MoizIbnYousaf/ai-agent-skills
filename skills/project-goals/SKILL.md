---
name: project-goals
description: Maintain a project's durable priorities, measurable outcomes, baselines and release gates. Use for cross-release progress or revisiting an existing goal, not defining a single task.
license: MIT
author: MoizIbnYousaf
---

# Project goals

Use existing project instructions and the actual current baseline. Find and reuse the canonical project goal ledger rather than creating a duplicate. Inspecting or remeasuring it is read-only unless the user requests a change. Keep durable priorities separate from single tasks.

1. Identify users and the outcome that matters. Rank at most five goals by impact; distinguish hard invariants from optimizations.
2. Give each goal a stable ID; for each record a metric or observable behavior, baseline, target, measurement method, scope, owner and decision date. A missing baseline is unknown, not zero.
3. Specify what would disprove success. Calibrate changed gauges in isolation with an injected defect and a zero-work case; report work counts. A passing check must witness useful behavior.
4. Prefer a reproducible experiment for choices that evidence can settle; reserve irreversible product and preference decisions for the user.
5. Re-measure using the same inputs and environment. For performance, repeat trials and report median and spread; pair or alternate runs if conditions drift. Report build/commit, uncertainty, regressions and whether a metric improvement translated into user benefit.
6. Update the ledger only with evidence and requested authority. Propose changes to priorities, targets or retirement as drafts until accepted; preserve IDs and past decisions.

Do not invent metrics or claim a passing simulation proves a live release. For a single task, read [define-goal](../define-goal/SKILL.md) instead.
