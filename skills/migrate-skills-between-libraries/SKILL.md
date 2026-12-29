---
name: migrate-skills-between-libraries
description: Use when moving skills between library workspaces or upgrading from a personal library to a team library. Export from one workspace, import into another.
---

# Migrate Skills Between Libraries

## Goal

Move skills from one library workspace to another without losing metadata, breaking dependencies, or duplicating entries.

## Guardrails

- Always use `--dry-run` before any mutating command in the target workspace.
- Always inspect the source library with `list` before you start.
- Always use `--format json` for structured output when scripting migrations.
- Never import skills without checking for name collisions in the target workspace first.

## Workflow

### Export: Identify skills to migrate from the source library

1. List all skills in the source workspace.

```bash
cd /path/to/source-library
npx ai-agent-skills list --format json --fields name,tier,workArea,branch,whyHere,collections,installSource
```

2. House copies (`tier` is `house`) are folders in `skills/`. For upstream picks, note `installSource`.

### Import: Add skills to the target workspace

3. For house copies, copy the skill's folder into the target:

```bash
cd /path/to/target-library
npx ai-agent-skills add /path/to/source-library --copy --skill <name> --area <workArea> --branch <branch> --why "<the reason from the old library>" --dry-run
npx ai-agent-skills add /path/to/source-library --copy --skill <name> --area <workArea> --branch <branch> --why "<the reason from the old library>"
```

4. Add upstream picks again from their original source:

```bash
npx ai-agent-skills add <owner>/<repo> --skill <name> --area <workArea> --branch <branch> --why "<the reason from the old library>" --dry-run
npx ai-agent-skills add <owner>/<repo> --skill <name> --area <workArea> --branch <branch> --why "<the reason from the old library>"
```

5. Check the target workspace.

```bash
npx ai-agent-skills validate --sources
```

## Gotchas

- Skill names must be unique per workspace. Check for collisions before importing.
- House copies are full folder copies — the source and target are independent after migration.
- Upstream picks point at the original author's repository, not at the library you took them from.
- Dependencies (`requires` field) must also be migrated. Check `info --format json` for each skill's dependency graph.
- Collection membership does not transfer automatically. Use `curate --collection <id>` to add migrated skills to target collections.
