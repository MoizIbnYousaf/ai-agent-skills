# For Your Agent

Paste this into your agent to have it build a skills library for you, or for your team.

```text
Build a skills library for me with `npx ai-agent-skills`. Follow these steps.

Use the CLI for every change. Do not edit `skills.json`, `README.md` or `WORK_AREAS.md` by hand. `npx ai-agent-skills help <command>` explains a command.

1. Ask me at most 3 short questions: what kinds of work the library is for, whether it should start small or broad, and whether it stays on this computer or goes to GitHub, private or public.
2. Look through the public library before you create mine. These commands read the library you are in, and a new one is empty.
   - `npx ai-agent-skills list --area <shelf> --fields name,description --limit 10`
   - `npx ai-agent-skills search <tool or task>`
   - `npx ai-agent-skills collections`
   - `npx ai-agent-skills info <skill>` says where a skill comes from. Read it there, or with `preview` when it is one of the few that are kept in the library.
3. Map my work to these shelves, and cover every one I named:
   - `frontend`: web UI, design systems, browser work
   - `backend`: APIs, data, security, infrastructure
   - `mobile`: iOS, Android, React Native, device testing
   - `workflow`: docs, testing, releases, files, research, planning
   - `agent-engineering`: prompts, evals, tools, agents
4. Create the library with `npx ai-agent-skills init-library <name>`, then `cd <name>` and stay there. If I already have a folder of skills, run `npx ai-agent-skills init-library . --import` in it instead, and tell me what it skipped.
5. Add 3 to 8 skills. Read each one before you add it.
   - From the public library: `npx ai-agent-skills add <skill>`
   - From GitHub: `npx ai-agent-skills add <owner>/<repo> --skill <skill>`
   - With `--copy` only for a skill I want to edit or own. Otherwise the library points to the author's version.
6. Give every skill `--area`, `--branch` and `--why`.
   - A branch groups skills on a shelf, such as `React Native / QA` or `Node / APIs`. Never `misc`.
   - The reason says what gap the skill fills for me. Good: "Covers React Native testing, so the mobile shelf has a real device check." Bad: "Looks useful."
7. Add `--feature` to the 2 or 3 skills on a shelf that a new teammate should install first.
8. Once there are 5 to 8 skills, put the best 3 to 5 in a set: `npx ai-agent-skills curate <skill> --collection starter-pack`.
9. Run `npx ai-agent-skills validate --sources` and fix what it finds.
10. If I want to share it, publish it. Make it private unless I said public.
    - `git init && git add . && git commit -m "Start skills library"`
    - `gh repo create <owner>/<name> --private --source=. --remote=origin --push`
11. Tell me what you added and why, which skills are featured, what is in the starter pack, and the command that installs it:
    - `npx ai-agent-skills install <owner>/<name> --collection starter-pack -p`
    - without a starter pack: `npx ai-agent-skills install <owner>/<name> -p`
```

The skill `skill-library` holds the same steps. It comes with the plugin, or with `npx ai-agent-skills install skill-library` in a folder that is not a library of its own.

## By hand

```bash
npx ai-agent-skills search accessibility

npx ai-agent-skills init-library my-library
cd my-library

npx ai-agent-skills add frontend-design --area frontend --branch Implementation --why "Our default for new screens." --feature
npx ai-agent-skills add anthropics/skills --skill webapp-testing --area workflow --branch Testing --why "Checks our pages in a real browser." --collection starter-pack
npx ai-agent-skills add conorluddy/ios-simulator-skill --skill ios-simulator-skill --area mobile --branch "React Native / QA" --why "Runs our app in the simulator." --collection starter-pack

npx ai-agent-skills validate --sources
```
