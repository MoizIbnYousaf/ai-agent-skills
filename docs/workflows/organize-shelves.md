# Organize Shelves

Use `curate` when a skill is in the wrong place or the note is weak.

Examples:

```bash
npx ai-agent-skills curate frontend-design --branch Implementation
npx ai-agent-skills curate frontend-design --why "I use this when I need stronger frontend execution patterns."
npx ai-agent-skills curate frontend-design --collection starter-pack
npx ai-agent-skills curate review
```

Naming a collection that does not exist yet creates it. `curate review` lists the skills that need another look, and `curate <name> --remove --dry-run` shows what taking one out would do.

The main fields to keep sharp are:

- `workArea`
- `branch`
- `whyHere`
- `notes`
- `tags`
- `labels`
- collection membership

Keep the shelf map small and legible. If the branch feels generic, fix the branch instead of adding more vague tags.
