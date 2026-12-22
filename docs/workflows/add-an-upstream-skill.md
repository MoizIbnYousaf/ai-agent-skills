# Add an Upstream Skill

Use `add` when you want a workspace entry but do not want to vendor the source.

From the bundled reference library:

```bash
npx ai-agent-skills add frontend-design --area frontend --branch Implementation --why "Our default for new screens."
```

From a GitHub repo:

```bash
npx ai-agent-skills add anthropics/skills --skill webapp-testing --area workflow --branch Testing --why "Adds browser checks to our test work."
```

`add` writes to the active workspace only.

It keeps the upstream metadata:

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
