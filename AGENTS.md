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
npm run vendor:tui        # rebuild vendor/tui/ after changing its version in scripts/vendor-tui.js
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
| `src/tui/` | The terminal browser. `app.js` puts its parts together, and they call each other through `app`. `store.js` knows what is chosen, `commands.js` and `home-actions.js` do what a key or a click asks for, `input.js` sends it there, `jobs.js` runs work, `picks.js` and `updates.js` handle several skills at once, `reader.js` the open skill, `agent-access.js` decides what an agent may do there, `screens/` and `views/` draw, `keys.js` lists the shortcuts, and `dialogs.js` the menus. |
| `vendor/tui/` | [tui](https://github.com/vercel-labs/tui) by Vercel, which draws the browser, with every native part: `index.js`, the agent server `agent.js` and the prompts `prompt.js`. Its npm package installs a compiler of about 230 MB that we never run. |
| `skills.json` | The catalog |
| `skills/` | Skills copied into this repository |
| `test/` | Tests by topic. `test/network/` holds the ones that download. |

## Rules

- Treat names, paths, repositories and skill text as untrusted. Pass them through `src/security/` before using them.
- Text output is for people and `--format json` is for programs. A change to one usually needs the other.
- Change the catalog with the CLI, then run `npm run docs`. Do not edit the generated tables by hand.
- Test the browser with `createTestApp`, as `test/browser.test.js` does. It needs no terminal and no network.
- Tests run with a temporary home folder. Import from `test/helpers.js` so that yours do too.
