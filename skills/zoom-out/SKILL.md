---
name: zoom-out
description: "Explicitly pause a stuck engineering discussion, reconsider assumptions and offer a fresh high-level perspective. Use only when the user requests zoom-out."
disable-model-invocation: true
license: MIT
author: MoizIbnYousaf
---
# Zoom out

Invoke only on an explicit zoom-out request, including literal /zoom-out. Do not invoke automatically. Stop pursuing the current tactic for this response, without interrupting running work or undoing changes.

- Restate the actual objective and why the current path exists.
- Separate facts, assumptions and untested explanations. Say which assumption would matter most if false.
- Look one layer above the implementation: what should the system accomplish, and what is the simplest credible alternative?
- Offer a small set of distinct options, tradeoffs and the one you recommend. Identify a cheap experiment to settle technical uncertainty.
- Return control of product or preference decisions to the user. Ask one meaningful question only when needed.

The goal is clearer judgment, not another long plan.
