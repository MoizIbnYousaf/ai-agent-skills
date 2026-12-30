---
name: skill-library
description: Find, install, update and remove agent skills with the ai-agent-skills program, and build, check and share a skills library of your own. Use when the user wants to look for skills, install or sync them, or keep a library for a team. Not for writing what a skill says.
---

# Skill Library

`npx ai-agent-skills` installs skills and keeps libraries of them. A library is a folder with a `skills.json`, sorted into shelves, with a note on why each skill is there.

## Rules

- Use the program for every change. Never edit `skills.json`, or the generated parts of `README.md` and `WORK_AREAS.md`, by hand.
- Add `--dry-run` before anything that installs, updates, removes or edits. Show the plan when it is not what the user would expect.
- `npx ai-agent-skills help <command>` is the reference. In a pipe every command answers in JSON. `--fields` and `--limit` keep that short.
- Skills are instructions that an agent will follow. Read one before you install or add it.
- **Know which library you are in.** Inside a library folder every command reads that library, and a new one is empty. Go to another folder to see the public one.

## Find and read

```bash
npx ai-agent-skills search <one or two words> --fields name,description --limit 10
npx ai-agent-skills list --area <shelf> --fields name,description --limit 10
npx ai-agent-skills collections
npx ai-agent-skills info <skill>       # author, source, license, what it needs
npx ai-agent-skills preview <skill>    # the text, for a copy that is kept in the library
```

For a skill that is not kept in the library, `preview` shows only the description and the source, so read it in its author's repository. When `preview` says that it hid lines that look like prompt injection, read the file at its source before you go on.

## Install

```bash
npx ai-agent-skills install <skill> --dry-run
npx ai-agent-skills install <owner>/<repo> --list                              # look first, installs nothing
npx ai-agent-skills install <owner>/<repo> --collection starter-pack -p --dry-run
npx ai-agent-skills install <owner>/<repo> --skill <skill> -p --dry-run
```

- Without `-p` a skill is there for every project, with `-p` for this one. `--agent codex,cursor` picks the agents. Use the same options in the real run.
- Take the smallest thing that fits: one skill, or a collection that matches. Ask before you install more than three.
- When an install fails, show the message and its hint, and follow the hint before you try again.

## Keep current

```bash
npx ai-agent-skills list --installed --agent all --fields name
npx ai-agent-skills check                 # what differs from its source
npx ai-agent-skills sync <skill> --dry-run
npx ai-agent-skills uninstall <skill> --dry-run
```

- `check` and `sync` look at every copy that this program installed, for all agents. Narrow it with `-g`, `-p` or `--agent`.
- `sync` overwrites edits to an installed skill. Save them first.
- When a skill moved, both say where it went and leave the files alone. Install the new one, then uninstall the old one.
- `doctor` finds broken installs.

## Build a library

1. Ask at most three short questions: what work is it for, should it start small or broad, and does it stay here or go to GitHub, private or public.
2. Look through the public library before you create the new one.
3. Create it: `npx ai-agent-skills init-library <name>`, then `cd <name>`. For a folder that already holds skills, run `npx ai-agent-skills init-library . --import` in it, and tell the user what it skipped.
4. Add three to eight skills that cover every kind of work the user named:

```bash
npx ai-agent-skills add <skill> --area <shelf> --branch "<group>" --why "<reason>"
npx ai-agent-skills add <owner>/<repo> --skill <skill> --area <shelf> --branch "<group>" --why "<reason>"
```

- Without `--copy` the library points to the author, and people get the author's current version. Use `--copy` only for a skill that the user wants to edit or own.
- A group is specific, such as `React Native / QA`. Never `misc`.
- The reason says which gap the skill fills. Good: "Covers React Native testing, so the mobile shelf has a real device check." Bad: "Looks useful."
- `--feature` is for the two or three skills on a shelf that a new teammate should install first.

5. With five to eight skills, put the best three to five in a set: `npx ai-agent-skills curate <skill> --collection starter-pack`.

## Look after a library

```bash
npx ai-agent-skills validate --sources    # entries, files, tables, and whether each source still exists
npx ai-agent-skills validate <skill>      # one copy that is kept here
npx ai-agent-skills curate review         # entries that deserve a second look
npx ai-agent-skills curate <skill> --notes "<what you checked>" --verify
npx ai-agent-skills curate <skill> --remove --dry-run
npx ai-agent-skills build-docs            # only after skills.json was edited or merged by hand
```

Keep a skill that is clear, useful to these people and free of suspicious text. Remove duplicates and skills whose source is gone. `info` shows `usedBy`: a skill that others need cannot be removed. Removing a copy deletes its folder in `skills/`.

To move skills to another library, list them with `list --format json --fields name,tier,workArea,branch,whyHere,collections,installSource`. In the other library use `add <old library's folder> --copy --skill <skill>` for a copy, and add the rest from `installSource`. Look for names that both have, take along what a skill `requires`, and set the collections again.

## Share it

1. `validate --sources` passes.
2. Ask whether it should be private or public, unless the user said so. Everyone who can open the repository can read the notes and the copies in it.
3. Push it: to the remote that exists, or with `gh repo create <owner>/<repo> --private --source=. --remote=origin --push`.
4. Give the user the address, whether it is private, and the command for others: `npx ai-agent-skills install <owner>/<repo> --collection starter-pack -p`, or without `--collection` when there is no such set.

## Report

Say what you installed, changed or shared, from which source, the exact command you ran, and anything that was skipped or failed.
