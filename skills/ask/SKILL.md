---
name: ask
description: Picks the right skill for a task, among the installed ones and the whole library. Use when the user asks which skill to use, or when several skills could fit and it is unclear which one does.
---

# Ask

Pick one skill. Do not list the library.

1. If the user named a skill, use that one.
2. A small, direct change needs no skill. Say so and do the work.
3. See what there is. Always run `sh <this skill's folder>/scripts/list.sh <this skill's folder>/..`, also when a skill that you know already seems to fit. About half of the skills are marked `[manual]`: your host does not show them to you, and the best one is often among them. Consider the other skills your host lists as well.
4. Choose by the result the user wants, not by a tool or a file they mention. Prefer the narrower skill. When a description says "for X use Y", follow it.
5. Read the whole `SKILL.md` of your choice, and of the runner-up when it is close, before you say what it does.
6. When two skills would deliver different things and nothing in the conversation decides, ask one short question.

## When nothing here fits

Search the library, from a folder that is not a skills library itself:

```bash
npx ai-agent-skills search <one or two words> --format json --fields name,description --limit 8
```

Every word has to match, so keep it short, and try another word when nothing comes back. `npx ai-agent-skills info <name> --format json` says who wrote a skill and where it comes from.

Say clearly that the skill is not installed, and give `npx ai-agent-skills install <name> --dry-run`. Install it only when the user asks. When nothing fits, say so and do the work without a skill.

## Answer

- **They asked which skill:** name one, say why in a sentence, and give one prompt they can send. Name the skill that comes after it if there is an obvious one. Then stop.
- **They asked for the work:** name the skill in one line, read it and start.
- **A `[manual]` skill** starts only when the user asked for that work, or called this skill to have it done. To start it, read its `SKILL.md` and follow it. When they only asked which one, name it and wait.
- "Don't run it" always wins.
