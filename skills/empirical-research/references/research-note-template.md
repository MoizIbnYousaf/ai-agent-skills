# Empirical Research Note and Verdict Template

Read this file in **Step 3** when pre-registering `docs/research/<YYYY-MM-DD>-<slug>.md` and in
**Step 5** when writing the chat verdict and closing the loop.

## Research note structure (`docs/research/<YYYY-MM-DD>-<slug>.md`)

Write Sections 1-3 **before** running any prototype or benchmark so thresholds stay locked.

```markdown
# <Title>

- **Date:** <YYYY-MM-DD>
- **Commit:** `<short-sha>`
- **Verdict:** <Pending | Adopt | Reshape | Reject | Defer>

## 1. Claim and decision
- **Claim:** <one falsifiable sentence>
- **Decides:** <the concrete decision and cost/risk surface>

## 2. Alignment audit
- **Principles:** <P# supports / conflicts / silent + Not for check; or inferred>
- **Goals & guards:** <G# target, priority rank, guards A/B at risk; or inferred>
- **Prior art:** <existing code, skill, or prior rejection with path/SHA>

## 3. Pre-registered thresholds (locked before execution)
- **Adopt if:** <quantitative/binary pass bar + guard hold>
- **Reshape if:** <smaller/scoped alternative condition>
- **Reject if:** <concrete disproof threshold or guard regression>
- **Defer if:** <ambiguous band + exact missing fact>
- **Falsifying prototype:** `<command>`, zero-work check: `<what proves real work ran>`, time box: <30 min>

## 4. Evidence
| Label | Finding | Command / Primary Source | Raw Output / Spread |
| --- | --- | --- | --- |
| `measured` | <ABBA median + spread, RAM delta, raw diff> | `<command>` | `<raw output>` |
| `read` | <fact from code/spec/issue> | `<path or URL>` | `<quote or line>` |
| `inferred` | <deduction (non-decisive alone)> | n/a | n/a |

## 5. Verdict, reopening triggers, and loop closure
- **Decision:** <Adopt / Reshape / Reject / Defer>
- **Better alternative found:** <none, or tested alternative + numbers>
- **What would flip this verdict:** <concrete condition>
- **Artifacts kept:** <patch path / test script path, if any>
- **Shift-left / principle / goal proposals:** <exact 1-2 line proposal, or none>
```

## Chat verdict block (Step 5)

Lead the reply with a tight executive block:

```
Verdict: Reject (do not add the disk cache).
Evidence: Interleaved ABBA repeat runs improved 1.1x (median 1.41 s -> 1.28 s, spread +/-0.05 s), below the 2x bar; parsing is 9% of runtime [measured].
Alignment: Conflicts with P3 (no hidden local state). G2 (run time) moves ~1%; peak RAM rose +18%.
Falsifier hit: Stale output after branch switches in 1 of 20 runs [measured].
Better alternative: Batching git subprocess calls gave 3.4x on the same fixtures [measured].
Confidence & flip trigger: Tested on 3 repos (<2k files); revisit if parsing exceeds 50% of runtime.
Next (loop closure): Propose shifting branch-switch cache safety into a pre-merge test; no edit to principles needed.
```
