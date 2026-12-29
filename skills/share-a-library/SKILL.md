---
name: share-a-library
description: Use when a managed library is ready to publish to GitHub and hand to teammates as an install command. Run the GitHub publishing steps, then return the exact shareable install command.
---

# Share A Library

## Goal

Turn a finished local library into a real shared artifact with a repo URL and an install command another agent can use.

## Preconditions

- You are already inside a managed library workspace.
- The library has been sanity-checked.
- You know whether the repo should be private or public. Ask if the user has not said. Notes, sources and house copies in the library become visible to everyone who can open the repo.

## Workflow

1. Check the library and its sources.

```bash
npx ai-agent-skills validate --sources
```

If it says that `README.md` or `WORK_AREAS.md` is out of date, run `npx ai-agent-skills build-docs`.

2. Publish the workspace to GitHub.

```bash
git init
git add .
git commit -m "Initialize skills library"
gh repo create <owner>/<repo> --private --source=. --remote=origin --push
```

Use `--public` in place of `--private` only when the user wants everyone to see it. Teammates can install from a private repo when their Git has access to it.

3. Return the exact shareable install command.

If the library has a `starter-pack` collection:

```bash
npx ai-agent-skills install <owner>/<repo> --collection starter-pack -p
```

Otherwise:

```bash
npx ai-agent-skills install <owner>/<repo> -p
```

## Guardrails

- Do not stop at `git init`. A shared library is not shared until the repo exists and the install command is ready.
- If the repo already exists, connect the existing remote and push instead of creating a duplicate.
- Prefer the collection install command when a curated starter pack exists.
- Return the actual repo coordinates you used, not placeholders.

## Done

Return:

- the repo URL, and whether it is private or public
- whether you shared a collection or the whole library
- the exact install command to hand to teammates
