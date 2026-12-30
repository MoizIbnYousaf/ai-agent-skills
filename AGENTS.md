# Working on ai-agent-skills

The program is written in [Blood](https://github.com/anomalyco/blood) 0.0.26. `package.blood` names the version, and `blood` uses it. npm only carries the finished programs and starts the right one.

```bash
export AI_AGENT_SKILLS_ROOT="$PWD"   # read the library from this folder

blood check                          # types and ownership
blood lint                           # must be clean
blood test                           # needs no network and no terminal
blood run -- list --area frontend    # run a command from the source
blood run -- validate                # skills.json, the bundled skills and the generated tables
blood run -- validate --sources      # also confirm that every upstream skill still exists
```

`blood guide` explains the language, and `blood guide std` lists the standard library.

## Building the programs

```bash
scripts/build.sh                         # for this machine, into npm/<system>-<processor>/
scripts/build.sh linux-x64 linux-arm64   # for others
node npm/cli.js list                     # start it as npx does

scripts/build.sh --stand-in              # the small program that the launcher is tested with
npm test                                 # the launcher, the package as npm installs it, and the program itself
```

`npm test` needs both builds first, and on Windows `blood test` needs the second one. Building needs Clang, and for Linux also `ld.lld` (`brew install lld` or `apt install lld`). An Apple silicon Mac builds for macOS and Linux, Linux for Linux, and Windows for Windows with the C++ build tools of Visual Studio. The programs for Linux are static, so they run on every distribution; the script downloads the C library for them once.

## Where things are

One namespace for each folder in `src/`, named `skills.<folder>`. A folder uses only the ones above it in this table.

| Path | What it holds |
| --- | --- |
| `src/core/` | Text, JSON that keeps its order and unknown keys, paths, safe writing of files, the one walk through folders, running programs, `Problem`, output, colors |
| `src/testing/` | What tests share: a home folder, a project and a library of their own, and a Git that never leaves this computer |
| `src/catalog/` | The types of `skills.json`, loading and saving, search, suggestions, collections, dependencies, moved skills, the rules of `validate`, the generated tables |
| `src/source/` | Understanding a source such as `owner/repo`, downloading it with Git, finding its skills, front matter, the check for suspicious text |
| `src/install/` | Agents and their folders, the record of each installed copy, `install`, `uninstall`, `sync`, `check`, `doctor` |
| `src/library/` | Which library is active, and making and editing people's own libraries |
| `src/cli/` | The table of commands, arguments, settings, help and schema, questions, and one file for each command |
| `src/browser/` | The terminal browser: state, keys, jobs, dialogs, screens, Markdown, colors, and what an agent may do there |
| `npm/cli.js` | The launcher that npm installs. It finds the program for this computer and starts it. It has to work on Node 20. Not in `bin/`: Claude Code puts that folder of a plugin on PATH, and claude.ai refuses a plugin that has one |
| `scripts/build.sh` | Builds the program for every system |
| `skills.json` | The catalog |
| `skills/` | Skills kept in this repository |
| `test/fixtures/` | The small library that the tests use, and the repositories it points to |
| `test/*.test.js` | The tests of the launcher, the package and the finished program, from outside |
| `test/stand-in/`, `test/typist/` | What these start: a small program in place of ours, and one that uses ours in a terminal that nobody sees |
| `.github/workflows/` | The checks of every change, the weekly look at the upstream skills, and the release |

## Rules

- Names, paths, repositories and skill text come from strangers. Check them before you use them, and never print their control characters.
- Text output is for people and `--format json` is for programs. A change to one usually needs the other. Keys that exist stay.
- Other programs read `skills.json`, `.skill-meta.json` and the `GENERATED` markers in a README. Keep reading every old form, and write only what changed.
- One table describes the commands. Arguments, help and the JSON schema all come from it.
- Files, programs, the clock and the terminal are services (`needs`), so that a test can replace them. There is no global state.
- `match` on an enum has no `_` case. A new case should not compile until somebody decided what it does.
- Comments say only what the code cannot.
- A test sits beside its file as `<file>_tests.blood`. It uses `test/fixtures/`, never the real catalog, the real home folder or the network. A fixed bug gets a test.
- Change the catalog with the program (`blood run -- add`, `blood run -- curate`). It also rebuilds the tables in `README.md` and `WORK_AREAS.md`; do not edit those by hand.
- Keep every credit: the author, the source and the license of a skill, the thanks in `README.md` and `CHANGELOG.md`, and `THIRD_PARTY_LICENSES.md`. New third-party code in the program needs a line there.
- The version stands in `package.json`, `package.blood`, `skills.json` and `src/core/version.blood`. `validate` compares the first three, `npm test` the last.

## Releasing

1. Put the new version in `package.json`, `package.blood`, `skills.json` and `src/core/version.blood`, and the version with its date in `CHANGELOG.md`. The workflow refuses a tag that does not agree with all of them.
2. Push the tag, such as `v6.0.0`. `release.yml` builds the five programs, packs them into one npm package, tries that package on macOS, Linux and Windows, and leaves a draft release on GitHub with the package, one archive for each system and their checksums.
3. Read the draft and publish it, then approve the job `npm`. Nothing reaches npm before that. A version with a `-` in it, such as `6.1.0-beta.1`, gets the tag `next`, so nobody receives it without asking.

`npm publish` in a checkout refuses, because one computer cannot build all the programs.
