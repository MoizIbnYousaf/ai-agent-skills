# Add an Upstream Skill

Use `add` when you want a skill in your library without copying its files. The entry points at the author's repository, so an install gets the current version.

From the public library:

```bash
npx ai-agent-skills add frontend-design --area frontend --branch Implementation --why "Our default for new screens."
```

From a GitHub repo:

```bash
npx ai-agent-skills add anthropics/skills --skill webapp-testing --area workflow --branch Testing --why "Adds browser checks to our test work."
```

Run it inside your library. `--dry-run` shows the entry without saving it, and `add <owner>/<repo> --list` shows what a repository has.

It keeps the author's metadata:

- `description`
- `source`
- `sourceUrl`
- `installSource`
- `tags`
- `labels`
- `requires`

You still choose:

- shelf
- branch
- why it belongs

So the facts come from the author and the judgment comes from you.

To confirm later that every one of these skills still exists, run `npx ai-agent-skills validate --sources`. It also says where a skill went when its author moved it.
