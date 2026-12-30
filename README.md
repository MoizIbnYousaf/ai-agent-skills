<h1 align="center">AI Agent Skills</h1>

<p align="center">
  The package manager for agent skills. Install the ones I like, or keep a library of your own.
</p>

<!-- GENERATED:library-stats:start -->
<p align="center">
  <a href="https://github.com/MoizIbnYousaf/Ai-Agent-Skills"><img alt="GitHub stars" src="https://img.shields.io/github/stars/MoizIbnYousaf/Ai-Agent-Skills?style=for-the-badge&label=stars&labelColor=313244&color=89b4fa&logo=github&logoColor=cdd6f4" /></a>
  <a href="https://www.npmjs.com/package/ai-agent-skills"><img alt="npm version" src="https://img.shields.io/npm/v/ai-agent-skills?style=for-the-badge&label=version&labelColor=313244&color=b4befe&logo=npm&logoColor=cdd6f4" /></a>
  <a href="https://www.npmjs.com/package/ai-agent-skills"><img alt="npm total downloads" src="https://img.shields.io/npm/dt/ai-agent-skills?style=for-the-badge&label=downloads&labelColor=313244&color=f5e0dc&logo=npm&logoColor=cdd6f4" /></a>
  <a href="https://github.com/MoizIbnYousaf/Ai-Agent-Skills#the-library"><img alt="Library structure" src="https://img.shields.io/badge/library-211%20skills%20%C2%B7%206%20shelves-cba6f7?style=for-the-badge&labelColor=313244&logo=bookstack&logoColor=cdd6f4" /></a>
</p>

<p align="center"><sub>18 copies kept here · 193 installed from their authors</sub></p>
<!-- GENERATED:library-stats:end -->

```bash
npx ai-agent-skills
```

That opens the library in your terminal as a bookcase, with a shelf for each kind of work and a book for each skill. Type to light up the books that match, pull out a shelf to read the spines, open a skill to read its files, and install one or several without leaving. It all works with the keyboard and with the mouse, and it is on your screen [in a blink](#how-fast-it-is). Press `?` to see every key.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/MoizIbnYousaf/Ai-Agent-Skills/main/docs/images/browser-light.png">
    <img alt="The library in a terminal, drawn as a bookcase: six shelves of colored book spines, a search box above them, and the chosen skill described below" src="https://raw.githubusercontent.com/MoizIbnYousaf/Ai-Agent-Skills/main/docs/images/browser-dark.png" width="860">
  </picture>
</p>

> **These are personal picks.** This is a set of skills I like, not a ranking, an official list or a security review. Other people wrote most of them, and each one belongs to its author under its own license. Skills are instructions your agent will follow, so read one before you install it.

### What you need

- macOS 15 or newer, 64-bit Linux, or Windows 10 or 11 with an x64 processor
- Node 20 or newer, which `npx` comes with, and Git to download skills
- `curl`, with which the browser shows you a skill before you install it. macOS, Windows and most of Linux have it
- on Windows also Microsoft's [Visual C++ Redistributable](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist) for x64, which many computers already have

On any other system use `npx ai-agent-skills@5`, which needs Node 22. After `npm install --global ai-agent-skills` you can leave out `npx`.

## Install a skill

```bash
npx ai-agent-skills install frontend-design          # for every project
npx ai-agent-skills install frontend-design -p       # for this project only
npx ai-agent-skills install pdf docx xlsx            # several at once
npx ai-agent-skills install --collection build-apps  # a whole set
npx ai-agent-skills anthropics/skills                # every skill in a GitHub repository
npx ai-agent-skills install openai/skills --list     # look before you install
```

Add `--dry-run` to see what would happen without changing anything. `--list` never installs. `--ref` takes a branch or a tag.

Skills go to `~/.claude/skills/`, or to `.agents/skills/` with `-p`. The short forms `swift`, `mktg` and `owner/repo` also install for Codex, in `~/.codex/skills/`. A skill folder that you made yourself is never replaced or removed unless you add `--force`.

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
| Frontend | 24 | Interfaces, design systems, browser work, and product polish. |
| Backend | 12 | Systems, data, security, and runtime operations. |
| Mobile | 25 | Swift, SwiftUI, iOS, and Apple-platform development. |
| Workflow | 41 | Files, docs, planning, release work, and research-to-output flows. |
| Agent Engineering | 66 | MCP, skill-building, prompting discipline, and LLM application work. |
| Marketing | 43 | Brand, strategy, copy, distribution, creative, SEO, conversion, and growth work. |
<!-- GENERATED:shelf-table:end -->

[WORK_AREAS.md](./WORK_AREAS.md) lists every skill. Some are copies kept in this repository, which install offline. The rest install from their authors' repositories, so you get the current version. A weekly check confirms that each of those still exists. When an author merges a skill into another one, installing the old name tells you the new one.

### Sets by other people

| Set | By | Install from this library | Get everything from the source |
| --- | --- | --- | --- |
| [pstack](https://github.com/cursor/plugins/tree/main/pstack) | Lauren Tan, at Cursor | `install --collection pstack` | `install cursor/plugins/pstack/skills` |
| [Emil Kowalski's skills](https://github.com/emilkowalski/skills) | Emil Kowalski | `install --collection emil-kowalski` | `install emilkowalski/skills` |
| [Matt Pocock's skills](https://github.com/mattpocock/skills) | Matt Pocock | `install --collection matt-pocock` | `install mattpocock/skills` |

Put `npx ai-agent-skills` in front of each command. Three names appear in two sets, and your agent can hold only one skill per name, so this library lists Matt's `tdd`, `teach` and `prototype`. Matt's beta skills come only from the source.

The marketing shelf comes from [marketing-cli](https://github.com/MoizIbnYousaf/marketing-cli), a separate project of mine. Install all of it with `npx ai-agent-skills mktg`. Many of its skills began with other people, above all with [Corey Haines' marketing skills](https://github.com/coreyhaines31/marketingskills), and its [notices](https://github.com/MoizIbnYousaf/marketing-cli/blob/main/THIRD_PARTY_NOTICES.md) name each of them.

### Collections

<!-- GENERATED:collection-table:start -->
| Collection | Why it exists | Start here |
| --- | --- | --- |
| `my-picks` | A short starter stack. These are the skills I reach for first. | `frontend-design`, `mcp-builder`, `pdf` |
| `build-apps` | Frontend, UI, and design work for shipping polished apps. | `frontend-design`, `figma-implement-design`, `shadcn` |
| `swift-agent-skills` | The main Swift and Apple-platform set in this library. Install it all at once or pick from it. | `swiftui-pro`, `swiftui-ui-patterns`, `swiftui-design-principles` |
| `build-systems` | Backend, architecture, MCP, and security work. | `mcp-builder`, `backend-development`, `database-design` |
| `test-and-debug` | QA, debugging, CI cleanup, and observability. | `playwright`, `webapp-testing`, `gh-fix-ci` |
| `docs-and-research` | Docs, files, research, and writing work. | `pdf`, `doc-coauthoring`, `docx` |
| `mktg` | The full upstream marketing-cli playbook. Install the whole set at once or pick from it. | `cmo`, `brand-voice`, `positioning-angles` |
| `pstack` | Lauren Tan's engineering skills from Cursor. Start with poteto-mode. | `poteto-mode`, `setup-pstack`, `poteto-help` |
| `emil-kowalski` | Emil Kowalski's skills for motion, polish and interface craft. | `emil-design-eng`, `animate-expo`, `animation-vocabulary` |
| `matt-pocock` | Matt Pocock's skills for planning, specs and well-designed code. | `setup-matt-pocock-skills`, `ask-matt`, `grill-me` |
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
| `init-library`, `import`, `add`, `build-docs` | Build your own library |
| `curate` | Move a skill to another shelf, change its note, or take it out |
| `catalog`, `vendor` | Other names for `add` and `add --copy` |
| `init`, `config` | Start a new skill, and choose your default agents |

`npx ai-agent-skills help` shows every option.

## How fast it is

Version 6 is a new program, written in [Blood](https://github.com/anomalyco/blood). Node only starts it.

| | 5.2.0 | 6.0.0 |
| --- | --- | --- |
| `--version` | 51 ms | 28 ms |
| `search pdf` | 56 ms | 32 ms |
| `list` | 60 ms | 34 ms |
| The bookcase is on the screen | 87 ms | 40 ms |
| Memory while you browse | 86 MB | 10 MB |
| Size of the npm package | 0.5 MB | 5.9 MB |

Nearly all that is left is Node: started without it, the program lists the library in 6 ms and draws the bookcase in 15 ms. `npx` adds about 170 ms of its own to both versions. The package is larger because it holds a finished program for each system. The size here is without the one for Windows.

<sub>Medians of 15 runs of the installed command on an Apple M6 with macOS 27.2 and Node 24.22, while the computer was busy with other work. The terminal had 120 columns and 40 rows.</sub>

## Where the skills come from

<details>
<summary>All source repositories</summary>

<!-- GENERATED:source-table:start -->
| Source repo | Skills |
| --- | --- |
| `cursor/plugins` | 58 |
| `MoizIbnYousaf/marketing-cli` | 43 |
| `mattpocock/skills` | 30 |
| `emilkowalski/skills` | 16 |
| `MoizIbnYousaf/Ai-Agent-Skills` | 12 |
| `anthropics/skills` | 11 |
| `openai/skills` | 9 |
| `Dimillian/Skills` | 4 |
| `wshobson/agents` | 4 |
| `rgmez/apple-accessibility-skills` | 3 |
| `ComposioHQ/awesome-claude-skills` | 2 |
| `andrewgleave/skills` | 1 |
| `arjitj2/swiftui-design-principles` | 1 |
| `AvdLee/Core-Data-Agent-Skill` | 1 |
| `AvdLee/Swift-Concurrency-Agent-Skill` | 1 |
| `AvdLee/Swift-Testing-Agent-Skill` | 1 |
| `bocato/swift-testing-agent-skill` | 1 |
| `conorluddy/ios-simulator-skill` | 1 |
| `dadederk/iOS-Accessibility-Agent-Skill` | 1 |
| `efremidze/swift-architecture-skill` | 1 |
| `Erikote04/Swift-API-Design-Guidelines-Agent-Skill` | 1 |
| `ivan-magda/swift-security-skill` | 1 |
| `PasqualeVittoriosi/swift-accessibility-skill` | 1 |
| `raphaelsalaja/userinterface-wiki` | 1 |
| `shadcn-ui/ui` | 1 |
| `twostraws/Swift-Concurrency-Agent-Skill` | 1 |
| `twostraws/Swift-Testing-Agent-Skill` | 1 |
| `twostraws/SwiftData-Agent-Skill` | 1 |
| `twostraws/SwiftUI-Agent-Skill` | 1 |
| `vanab/swiftdata-agent-skill` | 1 |
<!-- GENERATED:source-table:end -->

</details>

Two skills counted under this repository began with other people. [shersdk](https://github.com/shersdk) wrote and contributed `verification-agent`, and `ask-questions-if-underspecified` follows a post by [thsottiaux](https://github.com/thsottiaux). Thank you both. [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md) names the authors and licenses of everything that comes with the package.

## Contributing

Bug reports and fixes are welcome. For a new skill, read [CURATION.md](./CURATION.md) first: these are personal picks, so most suggestions are turned down. [AGENTS.md](./AGENTS.md) explains how the code is laid out.

Thanks to [addozhang](https://github.com/addozhang) for Kilo Code support, [modten](https://github.com/modten) for installing from Git addresses, [sraizada42](https://github.com/sraizada42) for the Rovo CLI, u/n00bmechanic13 on Reddit for the right VS Code folder, and everyone who reported a bug or asked for something. The [changelog](./CHANGELOG.md) names more of them.

[MIT license](./LICENSE)
