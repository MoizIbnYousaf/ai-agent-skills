---
name: audit-library-health
description: Use when checking the overall health of a skills library. Run doctor, validate, check for stale skills, and verify generated docs are in sync.
---

# Audit Library Health

## Goal

Verify that a skills library is consistent, up-to-date, and ready to share or install from.

## Guardrails

- Always use `--format json` for structured output when automating health checks.
- Never push a library to a shared repo before `validate --sources` passes.
- Use `--fields` to limit output when inspecting large catalogs.

## Workflow

1. From the library's folder, check the library itself.

```bash
npx ai-agent-skills validate --sources
```

This checks the required fields, the files of every house copy, collections, dependencies, and whether the generated docs are current. With `--sources` it also confirms that every upstream skill still exists, and says where a missing one went. That part needs a network.

2. Run doctor to check installed skills health.

```bash
npx ai-agent-skills doctor --format json
```

3. Compare the installed skills with their sources.

```bash
npx ai-agent-skills check --format json
```

4. If `validate` says that the generated docs are out of date, rebuild them.

```bash
npx ai-agent-skills build-docs
```

5. Review the curation queue for skills needing attention.

```bash
npx ai-agent-skills curate review --format json
```

Each entry has the skill's name, shelf, branch and the reasons it is on the list.

## Health Checklist

- [ ] `validate --sources` passes with no errors
- [ ] `doctor` reports no broken installs
- [ ] `validate` does not call the generated docs out of date
- [ ] No skills with empty `whyHere` fields

## Gotchas

- `validate`, `check` and `doctor` only read. They never change the library or an installed skill.
- `check` downloads each source to compare it, so it can take a while.
- The `curate review` queue looks at trust, tags, labels, collections, the branch name and how long ago a skill was last edited. It is a heuristic, not a mandate.
