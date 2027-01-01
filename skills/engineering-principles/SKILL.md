---
name: engineering-principles
description: Apply a compact set of engineering judgment principles to an explicit review, architecture decision, or stubborn implementation problem. Use when asked to evaluate the approach against engineering principles.
disable-model-invocation: true
license: MIT
author: MoizIbnYousaf
---

# Engineering principles

Choose the few principles that materially affect the decision; do not run every item as a ritual. Ground recommendations in actual code, runtime evidence, and the user's objective. Apply judgment to a decision; for authoring durable project rules, read [design-principles](../design-principles/SKILL.md).

| Principle | Useful question |
|---|---|
| Start with the real problem | Are we treating a symptom or an unsupported premise? What would falsify it? |
| Model the domain and its boundaries | Do types, invariants and ownership express what is allowed? Who can change state? |
| Prefer leverage | Can a simpler abstraction, tool or shared rule eliminate repeated work? Is the abstraction justified by real use? |
| Explore alternatives | What distinct designs solve the actual problem? What is the smallest experiment to distinguish them? |
| Experience first | How does this behave from the user's entry point, including errors, accessibility and degraded conditions? |
| Explain the numbers | Are the baseline, denominator, measurement method, uncertainty and comparison equivalent? |
| Simplify from first principles | Count indirection and hidden mutable state; remove obsolete or redundant layers after verifying callers and migration. Do not delete a working escape hatch prematurely. |
| Make operations recoverable | Can shared ownership be eliminated before adding serialization? Are retries idempotent, concurrent updates safe, failures visible and rollback paths tested? |
| Keep units verifiable | Can this change be proven in a small reversible slice, with independent review and a clear stop condition? |
| Test behavior | Does an actual observable outcome change when the implementation fails? Inspect the actual artifact or outcome; a mock or test count is not a production proof. |
| Encode lessons | Make repeated failures harder to repeat through types, tests, tools or a short durable rule; avoid long generic instruction lists. |
| Preserve human and context boundaries | Keep context concise, delegate independent work, solve reversible blockers, and escalate only decisions or access genuinely reserved for the user. |

When recommending a change, name the principle, the concrete observed issue, an alternative and how to verify improvement. If constraints conflict, explain the tradeoff rather than claiming one rule always wins.
