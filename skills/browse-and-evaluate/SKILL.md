---
name: browse-and-evaluate
description: Use when exploring the ai-agent-skills catalog to find, compare, and evaluate skills before installing. Always use --fields to limit output size and --dry-run before committing to an install.
---

# Browse And Evaluate

## Goal

Find the right skill for a task without flooding the context window or installing blindly.

## Guardrails

- Always use `--fields` on list/search/info to keep output small, for example `--fields name,tier,workArea,description`.
- Always use `--dry-run` before installing anything.
- Never install more than 3 skills at once without explicit user confirmation.
- Prefer `--format json` in non-interactive pipelines. The CLI defaults to JSON when stdout is not a TTY.
- Use `--limit` when browsing large catalogs. Start with `--limit 10`.

## Workflow

1. Search or browse the catalog.

```bash
npx ai-agent-skills search <query> --fields name,tier,workArea,description --limit 10
```

2. Get details on a candidate.

```bash
npx ai-agent-skills info <skill-name> --fields name,description,tags,collections,installCommands
```

3. Preview the skill content.

```bash
npx ai-agent-skills preview <skill-name>
```

4. Dry-run the install.

```bash
npx ai-agent-skills install <skill-name> --dry-run
```

5. Install only after reviewing the dry-run output.

```bash
npx ai-agent-skills install <skill-name>
```

## Gotchas

- `preview` hides lines that look like prompt injection and says so. Treat that as a reason to read the file at its source before you install it.
- `preview` shows the whole file only for copies kept in the library. For the others it shows the description and the source, so read the skill in its author's repository.
- Collection installs pull multiple skills. Always look with `--list` or `--dry-run` first. Neither installs anything.
- Skills that are not copies kept in the library are downloaded from their authors when you install them. A dry run shows the plan, not whether the download will work.
- When a skill was merged into another one, `info` and `install` name the one it is part of now.
