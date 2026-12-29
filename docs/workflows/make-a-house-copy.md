# Make a House Copy

Use `add --copy` when you want the files themselves inside your library.

```bash
npx ai-agent-skills add anthropics/skills --skill webapp-testing --copy --area workflow --branch Testing --why "We changed this one for our own pages."
npx ai-agent-skills add ~/repo --skill my-skill --area frontend --branch Components --why "Our own component rules."
```

A skill from a folder on your computer is always copied, so it needs no `--copy`.

Good reasons for a copy:

- you want the skill to work offline
- you want to edit the skill body locally
- you want a maintained house copy instead of a live upstream install

The files go into `skills/<name>/`, and the entry keeps the author and the source, so the credit stays with the person who wrote it. `vendor` is another name for `add --copy`.
