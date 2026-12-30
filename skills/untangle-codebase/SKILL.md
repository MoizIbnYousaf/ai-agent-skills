---
name: untangle-codebase
description: "Refactor a codebase or a named area so related changes stay together, dependencies are explicit, and behavior is easier to verify. Run only when the user explicitly requests an untangling pass."
disable-model-invocation: true
argument-hint: "[optional area or concern]"
---

# Untangle Codebase

Adapted from [Caldo AI's untangle-codebase](https://github.com/caldoai/skills/blob/f3cf47774975a7d9fca45730babf4ff7ad765ada/skills/untangle-codebase/SKILL.md). See the [original MIT license](LICENSE).

Read the target repository's instructions and check the working tree. Respect existing edits. Use the area the user named, or map the repository if they requested a whole-codebase pass. For a review request, stop after the diagnosis and proposed changes. For a refactor, carry the agreed scope through implementation and verification.

Comment cleanup and test cleanup are optional. Include them when the user asks for them. Keep unrelated cleanup outside the pass. Update tests as needed to verify the behavior affected by the refactor.

## Map what changes together

Start with entry points, module interfaces, imports, and tests. Use Git history where it can show which files repeatedly change together. Read implementation details where they establish a real dependency or requirement.

| Look for | Evidence |
| --- | --- |
| Hidden coupling | Duplicated rules, shared mutable state, undocumented call order, or one feature split across directories that always change together |
| Needless coupling | Callers reaching into internals, stable modules importing volatile policy, caller-specific flags in shared interfaces, or wrappers whose interfaces mirror their internals |
| Surplus | Unused paths, pass-through wrappers, or extension points with no real variation |
| Special cases | One-off branches, sleeps, retries, swallowed exceptions, and disabled tests that may encode a requirement |

Record each finding with its file and symbol, the requirement it serves, and an example of a change or failure it makes harder. Trace callers and tests before calling something unused. Distinguish workarounds from deliberate behavior such as compatibility handling or retries at an unreliable boundary.

## Design around the requirements

Group findings that share a cause. For each group, write a decision with the proposed owner of the behavior, the callers that will move, the behavior to preserve, and the check that would catch a regression. Prefer the smallest boundary that lets a typical change land in one place. Keep dependencies pointed toward stable contracts and add abstractions where there is evidence of real variation.

For example, if the command palette and toolbar both encode action availability, put the rule with the action and let both surfaces use it. Verify that each surface enables and disables the action under the same conditions.

## Refactor and verify

Establish a baseline with the repository's relevant checks. Make changes in slices that can be verified independently. Migrate callers before removing old paths. Preserve public behavior and existing data unless the user requested a behavior change. If the baseline is already failing, record what failed so the final checks can distinguish existing failures from regressions.

If comment cleanup is in scope, remove comments that simply narrate code. Keep rationale, external constraints, and explanations of workarounds that still apply. If test cleanup is in scope, do it after the structural changes. Replace brittle implementation assertions with behavior checks and remove redundant or vacuous tests only when the relevant regression coverage remains.

Revisit the changed boundaries and rerun relevant tests. Use an independent review if the host supports it and the user or repository authorizes delegation. Otherwise, review callers and behavior directly. Finish when the scoped decisions are implemented or explicitly deferred and the relevant behavior has been checked. Report the boundaries that changed, the checks that ran, and any remaining findings with reasons.
