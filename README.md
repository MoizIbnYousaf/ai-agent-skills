<h1 align="center">AI Agent Skills</h1>

<p align="center">
  The skills I work with, as one plugin for your coding agent. And the program that keeps them, or a library of your own.
</p>

<!-- GENERATED:library-stats:start -->
<p align="center">
  <a href="https://github.com/MoizIbnYousaf/Ai-Agent-Skills"><img alt="GitHub stars" src="https://img.shields.io/github/stars/MoizIbnYousaf/Ai-Agent-Skills?style=for-the-badge&label=stars&labelColor=313244&color=89b4fa&logo=github&logoColor=cdd6f4" /></a>
  <a href="https://www.npmjs.com/package/ai-agent-skills"><img alt="npm version" src="https://img.shields.io/npm/v/ai-agent-skills?style=for-the-badge&label=version&labelColor=313244&color=b4befe&logo=npm&logoColor=cdd6f4" /></a>
  <a href="https://www.npmjs.com/package/ai-agent-skills"><img alt="npm total downloads" src="https://img.shields.io/npm/dt/ai-agent-skills?style=for-the-badge&label=downloads&labelColor=313244&color=f5e0dc&logo=npm&logoColor=cdd6f4" /></a>
  <a href="https://github.com/MoizIbnYousaf/Ai-Agent-Skills#the-library"><img alt="Library structure" src="https://img.shields.io/badge/library-97%20skills%20%C2%B7%204%20shelves-cba6f7?style=for-the-badge&labelColor=313244&logo=bookstack&logoColor=cdd6f4" /></a>
</p>

<p align="center"><sub>74 copies kept here · 23 installed from their authors</sub></p>
<!-- GENERATED:library-stats:end -->

```bash
npx ai-agent-skills setup    # the plugin, in every agent on this computer that takes it
npx ai-agent-skills          # the library, in your terminal
```

Most of these skills are by other people: [Lauren Tan](https://github.com/cursor/plugins/tree/main/pstack), [Emil Kowalski](https://github.com/emilkowalski/skills), [Jakub Krehel](https://github.com/jakubkrehel/skills), [Matt Pocock](https://github.com/mattpocock/skills) and [more](./THIRD_PARTY_LICENSES.md). I chose them, put them in one place and made them work together. Each one belongs to its author under its own license.

> **These are personal picks.** This is a set of skills I like, not a ranking, an official list or a security review. Skills are instructions your agent will follow, so read one before you install it.

## Install the plugin

You need nothing but your agent. In Claude Code, inside a session:

```text
/plugin marketplace add MoizIbnYousaf/Ai-Agent-Skills
/plugin install ai-agent-skills@ai-agent-skills
```

Then start a new session and say what you want in plain words. When you do not know which skill fits, type `/ai-agent-skills:ask`, or `$ask` in Codex. Some skills start only when you call them, so that your agent does not begin a large review by itself.

| Agent | In your shell | Tried |
| --- | --- | --- |
| Claude Code | `claude plugin marketplace add MoizIbnYousaf/Ai-Agent-Skills`<br>`claude plugin install ai-agent-skills@ai-agent-skills` | Installed in every check of this repository |
| Codex | `codex plugin marketplace add MoizIbnYousaf/Ai-Agent-Skills`<br>`codex plugin add ai-agent-skills@ai-agent-skills` | Installed in every check of this repository |
| Antigravity | `agy plugin install https://github.com/MoizIbnYousaf/Ai-Agent-Skills` | Installed by hand |
| Pi | `pi install git:github.com/MoizIbnYousaf/Ai-Agent-Skills` | Installed by hand |
| Cursor | `git clone --depth 1 https://github.com/MoizIbnYousaf/Ai-Agent-Skills ~/.cursor/plugins/local/ai-agent-skills` | Not yet |
| Devin | `devin plugins install MoizIbnYousaf/Ai-Agent-Skills` | Not yet |
| Copilot CLI, Droid, Grok, Kimi, oh-my-pi, Qwen | Add this repository with the agent's own plugin command. Each finds its file here | Not yet |
| Amp, Gemini CLI, Goose, OpenCode, Windsurf and others | `npx ai-agent-skills install MoizIbnYousaf/Ai-Agent-Skills --agent opencode` copies the skills | Copying is tested |

`setup` runs the lines for Claude Code, Codex and Antigravity where it finds them, and updates a plugin that is there already. `--dry-run` shows them first. Please [tell me](https://github.com/MoizIbnYousaf/Ai-Agent-Skills/issues) how it went in an agent I have not tried.

<details>
<summary>Update or remove it</summary>

| Agent | Update | Remove |
| --- | --- | --- |
| Claude Code | `claude plugin marketplace update ai-agent-skills`<br>`claude plugin update ai-agent-skills@ai-agent-skills` | `claude plugin uninstall ai-agent-skills@ai-agent-skills`<br>`claude plugin marketplace remove ai-agent-skills` |
| Codex | `codex plugin marketplace upgrade ai-agent-skills`<br>`codex plugin add ai-agent-skills@ai-agent-skills` | `codex plugin remove ai-agent-skills@ai-agent-skills`<br>`codex plugin marketplace remove ai-agent-skills` |
| Antigravity | the same line as for installing | `agy plugin uninstall ai-agent-skills` |
| Pi | `pi update` | `pi remove git:github.com/MoizIbnYousaf/Ai-Agent-Skills` |

Do not add the plugin and copies of the same skills to one agent, or it shows them twice.

</details>

### Two more, from their authors

```bash
npx ai-agent-skills setup --all
```

That also installs these two in Claude Code, Codex and Antigravity. Nothing of them is kept here. They come from their own repositories, and what their authors change there reaches you with the next `setup --all`.

| Plugin | What it brings |
| --- | --- |
| [`marketing-cli`](https://github.com/MoizIbnYousaf/marketing-cli) | My marketing skills. Start with `cmo`. They use a program of their own: `npm install -g marketing-cli` |
| [`emil`](https://github.com/emilkowalski/skills) | All of Emil Kowalski's skills for motion, gestures and polish |

### Where to start

| You want to | Skill |
| --- | --- |
| know which skill fits | `ask` |
| agree on what to build | `grilling`, `vision`, `reframe` |
| plan something large | `wayfinder`, `architect` |
| understand code | `how`, `why`, `blast-radius` |
| find a bug | `diagnosing-bugs` |
| have a change reviewed | `code-review`, `interrogate`, `thermo-nuclear-code-quality-review` |
| build or polish an interface | `frontend-design`, `build-design`, `better-interface`, `emil-design-eng` |
| animate it | `better-motion`, `choreograph`, `gestures` |
| find a prompt worth running on your project | `find-me-a-prompt` |
| look something up | `research`, `deep-research`, `ui-research` |
| write | `technical-writing`, `readme`, `unslop`, `pr` |
| catch up or hand over | `ketchup`, `recap`, `handoff`, `meta` |

`emil-design-eng`, `choreograph`, `gestures`, `find-me-a-prompt` and `ui-research` come with Emil Kowalski's plugin.

## The program

`npx ai-agent-skills` opens the library in your terminal as a bookcase, with a shelf for each kind of work and a book for each skill. Type to light up the books that match, pull out a shelf to read the spines, open a skill to read its files, and install one or several without leaving. It all works with the keyboard and with the mouse, and it is on your screen [in a blink](#how-fast-it-is). Press `?` to see every key.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/MoizIbnYousaf/Ai-Agent-Skills/main/docs/images/browser-light.png">
    <img alt="The library in a terminal, drawn as a bookcase: four shelves of colored book spines, a search box above them, and the chosen skill described below" src="https://raw.githubusercontent.com/MoizIbnYousaf/Ai-Agent-Skills/main/docs/images/browser-dark.png" width="860">
  </picture>
</p>

### What you need

- macOS 15 or newer, 64-bit Linux, or Windows 10 or 11 with an x64 processor
- Node 20 or newer, which `npx` comes with, and Git to download skills
- `curl`, with which the browser shows you a skill before you install it. macOS, Windows and most of Linux have it

On any other system use `npx ai-agent-skills@5`, which needs Node 22. After `npm install --global ai-agent-skills` you can leave out `npx`.

### Install one skill

```bash
npx ai-agent-skills install frontend-design          # for every project
npx ai-agent-skills install frontend-design -p       # for this project only
npx ai-agent-skills install pdf docx xlsx            # several at once
npx ai-agent-skills install --collection build-apps  # a whole set
npx ai-agent-skills anthropics/skills                # every skill in a GitHub repository
npx ai-agent-skills install openai/skills --list     # look before you install
```

Add `--dry-run` to see what would happen without changing anything. `--list` never installs. `--ref` takes a branch or a tag.

Skills go to `~/.claude/skills/`, or to `.agents/skills/` with `-p`. The short form `owner/repo` also installs for Codex, in `~/.codex/skills/`. A skill folder that you made yourself is never replaced or removed unless you add `--force`.

To install for another agent, use `--agent` with `cursor`, `codex`, `amp`, `vscode`, `copilot`, `gemini`, `goose`, `opencode`, `letta`, `kilocode`, `rovo`, `windsurf`, `qwen` or `project`. Several work too, as in `--agent claude,codex`, and `--agent all` takes every one.

Later on:

```bash
npx ai-agent-skills check                            # what differs from its source
npx ai-agent-skills sync --all                       # update everything you installed
npx ai-agent-skills uninstall pdf docx               # remove skills
npx ai-agent-skills uninstall anthropics/skills      # remove all that came from a repository
```

`check` and `sync` look at every copy this tool installed, for all agents. `uninstall` with a name takes the global copy for Claude Code, or the one you mean with `-p` or `--agent`. With a repository it takes every copy, and asks first.

## The library

<!-- GENERATED:shelf-table:start -->
| Shelf | Skills | What it covers |
| --- | --- | --- |
| Frontend | 31 | Interfaces, design systems, browser work, and product polish. |
| Backend | 7 | Systems, data, security, and runtime operations. |
| Workflow | 36 | Files, docs, planning, release work, and research-to-output flows. |
| Agent Engineering | 23 | MCP, skill-building, prompting discipline, and LLM application work. |
<!-- GENERATED:shelf-table:end -->

[WORK_AREAS.md](./WORK_AREAS.md) lists every skill. The 74 in the plugin are kept in this repository, each at a fixed commit of its author, and install offline. The other 23 install from their authors' repositories, so you get the current version: Emil Kowalski's, and ten that are large or that your agent already has something like. A weekly check confirms that each of those still exists. When a skill moves or leaves, its old name tells you where to find it.

Version 6 had 211 skills. `npx ai-agent-skills@6 install <name>` still installs every one of them, and the [changelog](./CHANGELOG.md) lists the ones that left.

### Sets by other people

| Set | By | Install from this library | Get everything from the source |
| --- | --- | --- | --- |
| [pstack](https://github.com/cursor/plugins/tree/main/pstack) | Lauren Tan, at Cursor | `install --collection pstack` | `install cursor/plugins/pstack/skills` |
| [Emil Kowalski's skills](https://github.com/emilkowalski/skills) | Emil Kowalski | `install --collection emil-kowalski` | `install emilkowalski/skills` |
| [Jakub Krehel's skills](https://github.com/jakubkrehel/skills) | Jakub Krehel | `install --collection jakub-krehel` | `install jakubkrehel/skills` |
| [Matt Pocock's skills](https://github.com/mattpocock/skills) | Matt Pocock | `install --collection matt-pocock` | `install mattpocock/skills` |

Put `npx ai-agent-skills` in front of each command. This library has the part of each set that I use. Some names appear in two sets, and your agent can hold only one skill per name, so this library has Matt's `tdd` and `prototype`.

For marketing there is [marketing-cli](https://github.com/MoizIbnYousaf/marketing-cli), a separate project of mine with its own plugin, which `setup --all` installs.

### Collections

<!-- GENERATED:collection-table:start -->
| Collection | Why it exists | Start here |
| --- | --- | --- |
| `my-picks` | A short starter stack. These are the skills I reach for first. | `ask`, `no-prose`, `thermo-nuclear-code-quality-review` |
| `build-apps` | Frontend, UI, and design work for shipping polished apps. | `frontend-design`, `build-design`, `better-interface` |
| `build-systems` | Backend, architecture, MCP, and security work. | `architect`, `codebase-design`, `domain-modeling` |
| `test-and-debug` | Tests, debugging, reviews and CI cleanup. | `diagnosing-bugs`, `tdd`, `code-review` |
| `docs-and-research` | Docs, files, research, and writing work. | `readme`, `technical-writing`, `deep-research` |
| `pstack` | Lauren Tan's engineering skills from Cursor. Start with architect. | `architect`, `arena`, `benchmark-checklist` |
| `emil-kowalski` | Emil Kowalski's skills for motion, polish and interface craft. | `emil-design-eng`, `animation-vocabulary`, `apple-design` |
| `jakub-krehel` | Jakub Krehel's skills for building, reviewing and polishing interfaces. | `better-interface`, `interface-review`, `build-design` |
| `matt-pocock` | Matt Pocock's skills for planning, specs and well-designed code. | `code-review`, `codebase-design`, `diagnosing-bugs` |
<!-- GENERATED:collection-table:end -->

## Build your own library

A library is a folder with your skills, sorted into shelves, with a note on why each one is there. Put it on GitHub and your team can install from it.

```bash
npx ai-agent-skills init-library my-library
cd my-library

npx ai-agent-skills add frontend-design --area frontend --branch Implementation --why "Our default for new screens."
npx ai-agent-skills validate
```

Already have a folder of skills? Turn it into a library where it is:

```bash
npx ai-agent-skills init-library . --areas "mobile,workflow" --import --auto-classify
```

Guides:

- [Start a library](./docs/workflows/start-a-library.md)
- [Add a skill from another repository](./docs/workflows/add-an-upstream-skill.md)
- [Keep your own copy of a skill](./docs/workflows/make-a-house-copy.md)
- [Organize shelves](./docs/workflows/organize-shelves.md)
- [Update installed skills](./docs/workflows/refresh-installed-skills.md)

## For your agent

Your agent can build the library for you. Paste this:

```text
Set up a skills library for me with `npx ai-agent-skills`. Read this first and follow it:
https://raw.githubusercontent.com/MoizIbnYousaf/Ai-Agent-Skills/main/FOR_YOUR_AGENT.md
```

Every command except `browse` and `mcp` answers in JSON with `--format json`, and in a pipe also without it. `npx ai-agent-skills help --json` describes them all.

### Look through the library together

Open the browser with a door for agents:

```bash
npx ai-agent-skills browse --agent-access
```

Then add the MCP server to your agent. In Claude Code:

```bash
claude mcp add ai-agent-skills -- npx -y ai-agent-skills mcp
```

Other agents take the same command in their settings:

```json
{ "mcpServers": { "ai-agent-skills": { "command": "npx", "args": ["-y", "ai-agent-skills", "mcp"] } } }
```

The agent sees your screen as text, and can search, open skills and read them in front of you. It cannot install, choose, change or close anything. Only programs that run as you on the same computer can reach the browser, and only while it is open. The server speaks the MCP versions 2025-06-18, 2025-11-25 and 2026-07-28. Windows does not have this yet.

## Commands

| Command | What it does |
| --- | --- |
| `browse` | Open the library in the terminal |
| `mcp` | Let your agent look around in a browser you opened with `--agent-access` |
| `list`, `search`, `collections` | Find skills |
| `info`, `preview` | Read about one skill |
| `install`, `uninstall`, `sync` | Manage installed skills |
| `check`, `doctor`, `validate` | Find problems |
| `setup` | Install the plugin in your agents |
| `init-library`, `import`, `add`, `build-docs` | Build your own library |
| `curate` | Move a skill to another shelf, change its note, or take it out |
| `catalog`, `vendor` | Other names for `add` and `add --copy` |
| `init`, `config` | Start a new skill, and choose your default agents |

`npx ai-agent-skills help` shows every option.

## How fast it is

The program is written in [Blood](https://github.com/anomalyco/blood). Node only starts it.

| | 5.2.0 | 6.0.0 |
| --- | --- | --- |
| `--version` | 43 ms | 26 ms |
| `search pdf` | 49 ms | 27 ms |
| `list` | 49 ms | 28 ms |
| The bookcase is on the screen | 74 ms | 38 ms |
| Memory while you browse | 87 MB | 11 MB |
| Size of the npm package | 0.5 MB | 7.8 MB |

Nearly all that is left is Node: started without it, the program lists the library in 6 ms and draws the bookcase in 13 ms. `npx` adds about 170 ms of its own to both versions. The package is larger because it holds a finished program for each system.

<sub>Medians of 15 runs of the installed command on an Apple M6 with macOS 27.2 and Node 24.22. The terminal had 120 columns and 40 rows.</sub>

## Where the skills come from

<details>
<summary>All source repositories</summary>

<!-- GENERATED:source-table:start -->
| Source repo | Skills |
| --- | --- |
| `cursor/plugins` | 25 |
| `jakubkrehel/skills` | 14 |
| `mattpocock/skills` | 14 |
| `emilkowalski/skills` | 13 |
| `MoizIbnYousaf/Ai-Agent-Skills` | 10 |
| `anthropics/skills` | 7 |
| `openai/skills` | 3 |
| `caldoai/skills` | 2 |
| `ibelick/skills` | 2 |
| `github/gh-pr-artifact` | 1 |
| `google-gemini/demolab` | 1 |
| `janestreet/agent_skills` | 1 |
| `kunchenguid/vision` | 1 |
| `MaTriXy/skills-shpigford` | 1 |
| `shadcn-ui/ui` | 1 |
| `ychampion/ystack` | 1 |
<!-- GENERATED:source-table:end -->

</details>

[THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md) names the authors and licenses of everything that comes with the package.

## Contributing

Bug reports and fixes are welcome. For a new skill, read [CURATION.md](./CURATION.md) first: these are personal picks, so most suggestions are turned down. [AGENTS.md](./AGENTS.md) explains how the code is laid out.

Thanks to [shersdk](https://github.com/shersdk), who wrote and contributed `verification-agent`, [thsottiaux](https://github.com/thsottiaux), whose post became `ask-questions-if-underspecified`, [addozhang](https://github.com/addozhang) for Kilo Code support, [modten](https://github.com/modten) for installing from Git addresses, [sraizada42](https://github.com/sraizada42) for the Rovo CLI, u/n00bmechanic13 on Reddit for the right VS Code folder, and everyone who reported a bug or asked for something. The [changelog](./CHANGELOG.md) names more of them.

[MIT license](./LICENSE)
