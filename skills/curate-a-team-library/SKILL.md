---
name: curate-a-team-library
description: Use when building a managed team skills library for a real stack. Map work to shelves, browse before curating, write meaningful `whyHere` notes, and create a starter pack once the first pass is solid.
---

# Curate A Team Library

## Goal

Build a managed skills library that another teammate or agent can actually browse, trust, and install.

Do not hand-edit `skills.json`, `README.md`, or `WORK_AREAS.md` when the CLI already has the mutation you need.

## First Move

Start with a managed workspace.

```bash
npx ai-agent-skills init-library <name>
cd <name>
```

Ask at most 3 short questions before acting:

- what kinds of work the library needs to support
- whether the first pass should stay small and opinionated or aim broader
- whether the output should stay local or end as a GitHub repo, private or public

## Shelf System

Use these 5 work areas as the shelf system:

- `frontend`: web UI, browser work, design systems, visual polish
- `backend`: APIs, data, security, infrastructure, runtime systems
- `mobile`: iOS, Android, React Native, Expo, device testing, app delivery
- `workflow`: docs, testing, release work, files, research, planning
- `agent-engineering`: prompts, evals, tools, orchestration, agent runtime design

Map the user's stack to shelves before adding anything.

- Example: `React Native + Node backend` maps to `mobile` + `backend`.
- Add `workflow` only when testing, release, docs, or research are real parts of the job.
- Add `agent-engineering` only when the team is doing AI features, prompts, evals, or tooling.
- Make sure the first pass covers every primary shelf the user explicitly named.

## Discovery Loop

Browse before curating, outside the new workspace: these commands read the library you are in, and a new one is empty.

```bash
npx ai-agent-skills list --area <work-area>
npx ai-agent-skills search <query>
npx ai-agent-skills collections
```

If the user named multiple primary shelves, inspect each one before choosing skills.

## Mutation Rules

Keep the first pass small: around 3 to 8 skills.

- `add <name>` takes a skill from the public library, and `add <owner>/<repo> --skill <name>` one from GitHub. Both keep pointing at the author's repository, so the team gets the current version. Prefer this for other people's skills.
- `add <source> --skill <name> --copy` copies the files into `skills/`. Use it only for skills the team wants to edit or own.
- `import <folder>` brings in a whole folder of skills you already have.
- Add `--dry-run` to see the entry before it is saved.

Every mutation must include explicit curator metadata like `--area`, `--branch`, and `--why`.

Good branch names:

- `React Native / UI`
- `React Native / QA`
- `Node / APIs`
- `Node / Data`
- `Docs / Release`

Bad branch names:

- `stuff`
- `misc`
- `notes`

## Writing Good `whyHere`

`whyHere` is curator judgment, not filler.

- Mention the stack or workflow it supports.
- Mention the gap it fills in this library.
- Be honest about why it belongs here.

Good:

`Covers React Native testing so the mobile shelf has a real device-validation option.`

Bad:

`I want this on my shelf.`

## Featured Picks

Use `--feature` sparingly.

- keep it to about 2 to 3 featured skills per shelf
- reserve it for skills you would tell a new teammate to install first

## Collections

After the library has about 5 to 8 solid picks, create a `starter-pack` collection.

- Use `--collection starter-pack` while adding new skills. The first use creates the collection.
- Or use `npx ai-agent-skills curate <skill> --collection starter-pack` for existing entries.
- Keep the collection small and onboarding-friendly.

## Sanity Check

Before finishing:

```bash
npx ai-agent-skills list --area <work-area>
npx ai-agent-skills collections
npx ai-agent-skills validate --sources
```

- Run `list --area` for each primary shelf you touched.
- If you created `starter-pack`, confirm the install command looks right.
- `validate --sources` checks the library and confirms that every upstream skill still exists.
- Make sure the final shelf mix still matches the user's actual stack.

## Finish

Return:

- what you added
- which shelves you used and why
- which skills are featured
- what `starter-pack` contains, if you created one
- whether the library is local-only or ready to share
