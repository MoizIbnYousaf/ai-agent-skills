---
name: swarm
description: "Coordinate a user-requested multi-agent review or project across independent work lanes, with a lead, evidence, budgets and synthesis. Use only when the user asks for parallel agents."
disable-model-invocation: true
license: MIT
---
# Swarm

Run an outcome-led team, not an agent-count contest. Use the host's actual available agents, permissions and capacity.

1. Define one accountable owner, outcome, acceptance evidence and constraints. Inventory work already running.
2. Split genuinely independent work into lanes with precise inputs, owner, expected artifact, review scope and no overlapping writes. Prefer read-only independent reviewers; when writing, use isolated branches or worktrees.
3. Select the right environment and model for each lane. Respect concurrency, cost and access limits; stage batches if capacity is small. Do not use unapproved spend or give new access.
4. Have the lead track launched, running, finished, failed and blocked lanes by evidence. Never count an attempted launch or duplicate as completion. Carry context into later rounds.
5. Synthesize findings against the actual source and reproduce material claims. Establish one integration writer, independent verifier, rollback path and exact completion witness.
6. Report what shipped, what was verified and what remains. Stop when the accepted outcome is met; avoid interrupting ongoing work just to provide status.

Only delegate what the user authorized; do not bypass platform rules.
