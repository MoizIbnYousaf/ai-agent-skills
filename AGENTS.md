# Working on ai-agent-skills

Plain JavaScript (ES modules, no build step), Node 22 or newer.

```bash
npm test                  # everything, including tests that download from GitHub
npm run test:offline      # the same without those
npm run lint              # ESLint and Prettier
npm run format            # fix formatting
npm run validate          # check skills.json and the bundled skills
npm run docs              # rebuild the generated parts of README.md and WORK_AREAS.md
npm run check:upstreams   # confirm that every upstream skill still exists
```

## Where things are

| Path | What it holds |
| --- | --- |
| `bin/cli.js` | The entry point. It only calls `src/cli.js`. |
| `src/cli.js` | Reads the arguments, runs one command, writes the output |
| `src/commands/` | One file per command. `handlers.js` maps names to them; `registry.js` describes them for help and JSON schemas. |
| `src/catalog/` | Reading, checking, searching and editing `skills.json` |
| `src/install/` | Where skills go, how they are copied, and what is recorded about them |
| `src/library/` | The bundled library and people's own libraries |
| `src/sources/` | Understanding sources such as `owner/repo` and downloading them |
| `src/security/` | Checks on names, paths and content from outside |
| `src/tui/` | The terminal browser, built with Ink |
| `skills.json` | The catalog |
| `skills/` | Skills copied into this repository |
| `test/` | Tests by topic. `test/network/` holds the ones that download. |

## Rules

- Treat names, paths, repositories and skill text as untrusted. Pass them through `src/security/` before using them.
- Text output is for people and `--format json` is for programs. A change to one usually needs the other.
- Change the catalog with the CLI, then run `npm run docs`. Do not edit the generated tables by hand.
- Tests run with a temporary home folder. Import from `test/helpers.js` so that yours do too.
