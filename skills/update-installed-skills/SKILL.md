---
name: update-installed-skills
description: Use when syncing or updating previously installed skills to their latest version. Always dry-run updates before applying, and check for breaking changes.
---

# Update Installed Skills

## Goal

Keep installed skills current without breaking the agent's workflow or silently overwriting local customizations.

## Guardrails

- Always use `--dry-run` before running a real update.
- Check what is currently installed before updating. `npx ai-agent-skills list --installed` shows the global copies for Claude Code; add `-p` for the project, or `--agent all` for every agent.
- Without a target, `check` and `sync` look at every copy this tool installed, for all agents, global and project. Name one with `--agent`, `-g` or `-p` when the user means only that one.
- Never update all skills at once in production without reviewing the dry-run output.
- Use `--format json` to capture structured update results for logging.

## Workflow

1. List currently installed skills.

```bash
npx ai-agent-skills list --installed --agent all --format json --fields name
```

2. See which skills differ from their source.

```bash
npx ai-agent-skills check
```

3. Dry-run the update.

```bash
npx ai-agent-skills sync <skill-name> --dry-run
```

4. Apply the update after reviewing.

```bash
npx ai-agent-skills sync <skill-name>
```

5. For bulk updates, review each skill's dry-run output.

```bash
npx ai-agent-skills sync --all --dry-run
```

## Gotchas

- `sync` downloads skills from GitHub again. If the repo is gone or the download fails, the installed copy stays as it is.
- When a skill was merged into another one, `check` and `sync` name it and keep your files. Install the new one, then uninstall the old.
- Changes you made to an installed skill are overwritten by sync. Back them up first. Folders that this CLI did not install are left alone.
- `check` downloads each source to compare it, so it can take a while.
- `uninstall <owner>/<repo>` removes everything that came from one repository. Look with `--dry-run` first; without a terminal it needs `--yes`.
