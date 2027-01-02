# Changelog

All notable changes to this project will be documented in this file.

## [7.2.0] - 2027-01-02

### Added
- `find-me-a-prompt` by Emil Kowalski. It looks at your project, finds which of a short list of well-known prompts fit it, shows where in the code it saw that, and runs the one you pick. It installs from his repository, and comes with his plugin. It is in the collection `emil-kowalski`.

## [7.1.0] - 2027-01-01

### Removed
- Five skills that I did not use or that another skill here covers: `teach` (`socratic-tutor` stays), `retro` (`reflect` stays), `recall` (`recap` stays), `figure-it-out` (`wayfinder` and `architect` stay) and `typescript-best-practices`. They are still where Matt Pocock and Lauren Tan keep them, and their old names lead there. Copies that you installed stay as they are.

## [7.0.1] - 2026-12-31

### Added
- Six focused, host-neutral workflows: project-goals, define-goal, design-principles, zoom-out, swarm, and engineering-principles. Five are manual-only, keeping automatic context small.
- These authored workflows work without machine-specific configuration.

## [7.0.0] - 2026-12-30

The library is now a plugin that your agent can install, and it has 95 skills in place of 211. The program and every command stay. Copies that you installed stay as they are.

### Added
- The repository is a plugin for Claude Code, Codex, Antigravity and others. It brings 73 skills, and [the README](./README.md#install-the-plugin) has the line for each agent.
- `ai-agent-skills setup` installs the plugin in Claude Code, Codex and Antigravity with their own commands, and looks whether it is there. `--dry-run` shows the commands. With `--all` it also installs [marketing-cli](https://github.com/MoizIbnYousaf/marketing-cli) and [Emil Kowalski's skills](https://github.com/emilkowalski/skills), as plugins that come from their own repositories.
- `ask` picks the right skill for a task. `skill-library` lets your agent use this program, and takes the place of nine smaller skills.
- 27 more skills: 14 by Jakub Krehel for interfaces, `extract-taste` and `find-references` by Julien Thibeaut, `thermo-nuclear-code-quality-review` by Cursor, `readme` by Josh Pigford, `vision` by kunchenguid, `deep-research` by Google, `empirical-research` by ychampion, `socratic-tutor` by Jane Street, `prune-tests` and `untangle-codebase` by Maze, `gh-pr-artifact` by GitHub, and `meta` and `recap`.
- A library can say that a skill left it and where it is now. `install`, `info`, `sync`, `check` and shared libraries tell you.
- The collection `jakub-krehel`.

### Changed
- 73 of the 95 skills are kept in this repository, at a fixed commit of their author, which `skills.json` names. They install offline, and an author's later change arrives with a new version of this package. The other 22, Emil Kowalski's among them, still install from their authors. A copy that you installed with version 6 still follows its author.
- Some of these copies were edited, so that they work in any agent and without skills that are not here. The history has the author's files first and the edits after them.
- `npx ai-agent-skills mktg` and `swift` no longer install anything. They print the command that does.
- `add` with one of these skills makes your library point to its author, when the copy here has the author's own text.
- `validate` no longer asks other authors to begin their descriptions with "Use when".
- When this library does not have a name, `install`, `info` and `preview` say that version 6 had more skills, with the command to get it.
- The launcher in the npm package is `npm/cli.js`. It was `bin/cli.js`. The programs moved with it, to `npm/<system>-<processor>/`, also in the archives of a release.

### Removed
145 skills left the library. Most of them are still where their authors keep them, and `npx ai-agent-skills@6 install NAME` installs each one as before.

- The marketing skills are in [marketing-cli](https://github.com/MoizIbnYousaf/marketing-cli), and their old names lead there: `cmo`, `brand-voice`, `positioning-angles`, `audience-research`, `competitive-intel`, `landscape-scan`, `marketing-setup`, `document-review`, `create-skill`, `pricing-strategy`, `reverse-engineer-marketing`, `marketing-teardown`, `direct-response-copy`, `seo-content`, `lead-magnet`, `email-sequences`, `send-email`, `social-campaign`, `postiz`, `creative`, `image-gen`, `higgsfield-generate`, `brand-kit-playground`, `frontend-slides`, `video-content`, `remotion-video`, `text-to-speech`, `seo-audit`, `ai-seo`, `off-page-seo`, `openseo`, `page-cro`, `conversion-flow-cro`, `conversion-tracking`, `ab-testing`, `ads`, `churn-prevention`, `referral-program`, `free-tool-strategy`, `lead-generation`, `marketing-loops`, `startup-launcher`, `marketing-psychology`
- Nine skills about libraries became `skill-library`: `audit-library-health`, `browse-and-evaluate`, `build-workspace-docs`, `curate-a-team-library`, `install-from-remote-library`, `migrate-skills-between-libraries`, `review-a-skill`, `share-a-library`, `update-installed-skills`
- Nine other copies were kept here. Their old names lead to the copies in version 6: `backend-development`, `database-design`, `llm-application-dev`, `code-documentation`, `ask-questions-if-underspecified`, `best-practices`, `changelog-generator`, `content-research-writer`, `verification-agent`
- cursor/plugins: `automate-me`, `maintain-formal-verification-skill`, `make-bot-ui`, `poteto-help`, `poteto-mode`, `principle-attack-the-premise`, `principle-boundary-discipline`, `principle-build-the-lever`, `principle-encode-lessons-in-structure`, `principle-exhaust-the-design-space`, `principle-experience-first`, `principle-explain-the-number`, `principle-fix-root-causes`, `principle-foundational-thinking`, `principle-guard-the-context-window`, `principle-laziness-protocol`, `principle-make-operations-idempotent`, `principle-migrate-callers-then-delete-legacy-apis`, `principle-minimize-reader-load`, `principle-model-the-domain`, `principle-never-block-on-the-human`, `principle-outcome-oriented-execution`, `principle-prove-it-works`, `principle-redesign-from-first-principles`, `principle-separate-before-serializing-shared-state`, `principle-sequence-verifiable-units`, `principle-subtract-before-you-add`, `principle-test-behavior-not-implementation`, `principle-type-system-discipline`, `setup-pstack`, `swarm`
- mattpocock/skills: `ask-matt`, `grill-with-docs`, `implement`, `implement-spec`, `setup-matt-pocock-skills`, `to-spec`, `to-tickets`, `triage`, `git-guardrails-claude-code`, `migrate-to-shoehorn`, `scaffold-exercises`, `grill-me`, `to-questionnaire`, `wait-what`
- openai/skills: `openai-docs`, `figma`, `sentry`, `linear`, `figma-implement-design`, `notion-spec-to-implementation`
- anthropics/skills: `doc-coauthoring`, `canvas-design`, `webapp-testing`, `brand-guidelines`
- Dimillian/Skills: `swiftui-ui-patterns`, `swiftui-view-refactor`, `swift-concurrency-expert`, `swiftui-performance-audit`
- emilkowalski/skills: `animate-expo`, `ask-emil`, `ask-sonner`, `write-swift`
- rgmez/apple-accessibility-skills: `appkit-accessibility-auditor`, `swiftui-accessibility-auditor`, `uikit-accessibility-auditor`
- andrewgleave/skills: `writing-for-interfaces`
- arjitj2/swiftui-design-principles: `swiftui-design-principles`
- AvdLee/Core-Data-Agent-Skill: `core-data-expert`
- AvdLee/Swift-Concurrency-Agent-Skill: `swift-concurrency`
- AvdLee/Swift-Testing-Agent-Skill: `swift-testing-expert`
- bocato/swift-testing-agent-skill: `swift-testing`
- conorluddy/ios-simulator-skill: `ios-simulator-skill`
- dadederk/iOS-Accessibility-Agent-Skill: `ios-accessibility`
- efremidze/swift-architecture-skill: `swift-architecture-skill`
- Erikote04/Swift-API-Design-Guidelines-Agent-Skill: `swift-api-design-guidelines-skill`
- ivan-magda/swift-security-skill: `swift-security-expert`
- PasqualeVittoriosi/swift-accessibility-skill: `swift-accessibility-skill`
- raphaelsalaja/userinterface-wiki: `userinterface-wiki`
- twostraws/Swift-Concurrency-Agent-Skill: `swift-concurrency-pro`
- twostraws/Swift-Testing-Agent-Skill: `swift-testing-pro`
- twostraws/SwiftData-Agent-Skill: `swiftdata-pro`
- twostraws/SwiftUI-Agent-Skill: `swiftui-pro`
- vanab/swiftdata-agent-skill: `swiftdata-expert-skill`
- With them went the collections `swift-agent-skills` and `mktg`, and the shelves Mobile and Marketing.

Thanks to everyone who wrote them, and to [shersdk](https://github.com/shersdk) for contributing `verification-agent`.

### Fixed
- `wizard` keeps an apostrophe in a saved value.

Libraries of other people that link to copies which were kept here need version 7 to find them.

## [6.0.0] - 2026-12-30

The whole program is new, written in [Blood](https://github.com/anomalyco/blood). It starts at once, and npm installs nothing but the program and the library. Every command, option and key of 5.2.0 still works.

### Changed
- It runs on macOS 15 or newer, on 64-bit Linux, and on Windows with an x64 processor. On any other system it says so and names `npx ai-agent-skills@5`. Node only starts it, and Node 20 is enough.
- `sync` and `check` look at every copy this tool installed, for all agents, global and project. They used to look at Claude Code or at two folders, so a copy for Codex went stale while `check` said that nothing needed an update. Use `-g`, `-p` or `--agent` for less.
- `uninstall` leaves a folder alone that this tool did not install, unless you add `--force`.
- An option that a command does not take is an error. It used to be ignored, so the command did something else than you asked. The same goes for a word too many, as in `check global`.
- `sync --all pdf` updates `pdf` wherever it is installed. It updated every skill.
- JSON on stdin is checked: unknown keys, wrong types, and text in place of `true` or `false` are errors. `feature` works there too; it was ignored.
- `--fields` with an unknown field, and `list` or `search` with an unknown shelf or category, say so. They used to print empty results.
- `list` and `install` print one line for each skill. `info` has the details.
- `add` is the one command that puts a skill in your library. `add --copy` keeps the files there, also for a skill from GitHub. `catalog` and `vendor` still work.
- `add` asks only for what is missing, and says exactly which value is wrong.
- A dry run of a whole shared library no longer asks first, because it changes nothing.
- Editing a library writes only what changed in `skills.json`. The first edit used to rewrite nearly every entry.
- `help --json` says the same in far less text.
- The library has 211 skills. Emil Kowalski merged six of his into `emil-design-eng` and `improve-animations`, and marketing-cli merged ten of its own and added `marketing-setup` and `marketing-teardown`. The descriptions of all marketing skills are current again.
- The license of `doc-coauthoring` is recorded as "Not stated", because its author states none.

### Added
- `install`, `uninstall` and `sync` take several names, as in `install pdf docx`.
- `uninstall owner/repo` removes everything that came from a repository, for all agents. It asks first. Thanks to bgeesaman.
- `--agent` takes several agents, as in `--agent claude,codex`, and `all`. Thanks to maheshrijal.
- `--agent windsurf`, thanks to g594xz, and `--agent qwen`, thanks to modten. Skills in OpenCode's newer `skills` folder are found too. Thanks to Back1ng.
- `validate --sources` confirms that every upstream skill in your library still exists, and says where a missing one went. A repository that gives no answer is listed apart from what is gone.
- A library can say where a skill moved. `install animate` now answers that it is part of `emil-design-eng`, and `info`, `check`, `sync` and shared libraries know it too.
- `install --ref` installs a branch or a tag.
- With `--format json`, `install`, `uninstall` and `sync` list the result for each skill and folder.
- `uninstall --all`, `check --agent`, and filters, fields and paging for `list --installed`.
- `validate` takes the name of a skill, and `build-docs` and `add` work in this repository.
- The key list in the browser, on `?`, can run what it lists.

### Security
- A skill that another tool installed is no longer taken for one of ours and replaced, also when that tool left a `.skill-meta.json`.
- Taking a skill out of a library deletes only its own folder. A wrong `path` in `skills.json` could delete the whole library.
- A library whose `skills.json`, `README.md`, `WORK_AREAS.md` or `skills` is a link to something with another name outside the library is not changed. A library from somebody else could write into any file of yours that way.
- Control codes in descriptions and skill files no longer reach your terminal.
- The browser's warning about prompt injection also catches lines with invisible characters in them.
- Links in a skill open only when they lead to a web or mail address.
- A paste can no longer choose from a menu in the browser, and holding Enter can no longer install a skill.

### Fixed

Installing and updating
- `--list` never installs or adds. It did when you gave it the name of a skill or a collection.
- `owner/repo@skill` installs that one skill from a shared library too. It installed all of them.
- Repositories with a dot in their name, such as `vercel/next.js`, work. So do `../folder`, addresses copied from GitHub that end in a slash or in `SKILL.md`, and branches with a slash. Thanks to JtMotoX.
- A Git address can name a branch, as in `https://host/repo.git#branch`.
- Skills from a library in a subfolder can be updated.
- A skill that moved inside its repository is found again by `sync`.
- Skills installed from this library before their entry pointed to the author can be updated.
- A folder that cannot be written no longer stops the install for the other agents.
- A missing branch, a missing repository, missing access and a missing connection each give their own message, without the raw Git command.
- `check` says when it could not compare a skill, and no longer calls one changed because its scripts were run.
- A skill named twice is installed once.
- A colon in a description no longer hides a skill's name and description.
- What a stopped install or update left behind is repaired on the next run.
- A broken link in a skills folder can be uninstalled.
- One wrong dependency in a library no longer stops every other install.
- An empty `--agent` is an error. `uninstall` took it for Claude Code.
- `version` and other commands that need no folder work in one that was deleted.
- `doctor` names the broken folders, and leaves Codex's own `.system` folder out.
- `doctor` fails when a file is where the skills folder of an agent should be. It passed, though nothing could be installed there.

Finding and reading
- `search "code review"` finds `code-review`. Words may come in any order.
- `--tags` finds tags with capitals.
- "Did you mean" puts the closest name first.
- `--limit` and `--offset` also work in text and for the list of a repository, and numbers such as `10abc` are refused.
- `info` no longer prints `undefined` for a missing author or license, and `info --fields name` gives only the name.
- The title you give a shelf is used everywhere, not only in its heading.
- `preview` says when the files of a skill are missing, in place of calling the skill unknown.

Your own library
- Several commands at once no longer lose each other's entries, and an edit that fails halfway changes nothing.
- A `README.md` without our markers no longer blocks every edit, and a `WORK_AREAS.md` you wrote yourself is no longer replaced.
- `import` keeps the author and the source of other people's skills. It recorded them as yours.
- Folder names on your computer no longer end up in the files you publish.
- `add` keeps `--feature`, `--verify` and `--last-verified` for skills from this library, and points copies kept here at the right folder. `--last-verified` takes only a date.
- `add` understands `owner/repo@skill`, no longer drops a second `--skill` without a word, and refuses what `validate` would reject.
- Links to skills work when the main branch of their repository is not called `main`.
- `curate --remove --dry-run` works without `--yes`. A dry run also finds what the real run would refuse.
- Removing a skill that was imported in place keeps your folder.
- `import --auto-classify` no longer sorts a skill by letters inside other words.
- `curate review` shows what `import` marked for review, and gives a list with `--format json`.
- `validate` finds collections with missing skills, and reports a missing README like any other problem.
- The 50 MB limit counts the whole skill. It was counted for each folder.
- Library names with `#`, `<`, accents or other scripts work, and `init` no longer writes an empty name for a name in another script.
- `init-library <name> --import` no longer makes an empty library and calls it done.
- A shelf named twice appears once.
- `import` recognizes the library's own folder through a link, and does not copy its skills again.
- "1 skill" is no longer "1 skills".

Browser
- `r` tries the page you are looking at again. It could install a skill that had failed before.
- `q` and a click beside "Leave without saving?" keep the form.
- A `skills.json` with a mistake in it no longer ends the browser.
- What failed after you left the browser is reported.
- "Update all" keeps the copies of one skill apart, and an open skill shows its new text after an update.
- Undo puts back the same skill, from the same source and version.
- Reading a repository can be canceled and tried again, and its list no longer opens while you type.
- Copies for every agent are shown, compared, updated and removed, not only those for Claude Code. Removing one keeps the mark on the others.
- `U` no longer updates skills that are not on the screen without naming them.
- With skills chosen, a search can start with `i`. It opened the install dialog. `space` on the name of a shelf no longer chooses a book out of sight.
- A skill that has left the library is no longer counted as chosen, the same install asked for twice runs once, and an undo that no longer fits is gone.
- A comparison that cannot start says so, and one that you stopped stays stopped.
- A skill opened from the review list, or in a window made wider, shows its text.
- A right click while the key list is open no longer opens a dialog under it.
- The wheel scrolls the list of agents.
- Esc, `ctrl+l`, tab and finished installs no longer take you to another skill.
- Tables, links and code in a skill are drawn as they should be, and no line starts with a stray comma.
- Text is readable on every background, text that is cut ends in `…`, and everything you can click answers to the pointer.
- The first picture no longer flashes in the wrong colors.

For agents and programs
- Every failure is in `errors`. Some commands exited with 1 and an empty list. Late warnings, and those about your settings file, are in the JSON too.
- `import --dry-run` says `dryRun: true` in `data`, like other dry runs, and each of its `failures` has a `layout`.
- The `.skill-meta.json` of a skill that comes with this package no longer has `repo`, `ref`, `subpath` and `installSource`. They were always `null` there.
- The schema in `help --json` matches what the commands take and print.
- `build-docs --dry-run` says under `currentlyInSync` with `true` or `false` whether each document is up to date, and no longer gives both in full, and `init-library --import` reports the library as well as the import.
- `mcp` speaks the MCP versions 2025-06-18, 2025-11-25 and 2026-07-28. Clients from before June 2025, which know only 2024-11-05 or 2025-03-26, can no longer connect.
- `mcp` finds the open browser when it was started with another `TMPDIR`, which is how many apps start it. It says when something was refused, and stops waiting after a time.
- An agent sees open dialogs, can put a shelf back, and long text no longer freezes the browser.
- `config` checks its values, saves all of them or none, and takes `--format`.

Skills in this repository
- `database-design` no longer creates an index concurrently inside a transaction, which PostgreSQL refuses. Two more examples there failed and are fixed. Thanks to jimwellh.
- `llm-application-dev` no longer uses `gpt-4`, which OpenAI has shut down.
- Two links in `best-practices` lead somewhere.
- `share-a-library` makes a private repository unless you ask for a public one.
- The guides for libraries no longer tell you to run `build-docs` after every change.

## [5.2.0] - 2026-12-21

### Added
- Enter on a shelf pulls it out, so you can read the names on the spines. Esc puts it back.
- Choose several skills with `space`, or by clicking their boxes, and install them together.
- Remove an installed skill with `x`, and put it back with `z`. Only copies that this tool installed can be removed or updated.
- `=` compares what you installed with its source, and `U` updates everything that changed.
- A running install shows its time and can be canceled with `ctrl+x`. What failed can be tried again with `r`.
- An open skill lists its other files, on `f`, and links to similar skills and to the sets it is in.
- Every skill has a menu with all you can do with it: right-click it, or press `.` in the list and `ctrl+o` anywhere.
- `#` shows the library in numbers, and each number leads to its skills.
- Drag the line between the list and the skill to resize them, or press `<` and `>`.
- `browse --agent-access` lets an agent on your computer look around in the open browser, through `ai-agent-skills mcp`. It can search and read, and it cannot install, change or close anything. Windows does not have this yet.

### Changed
- Everything in the browser works with the keyboard and with the mouse.
- Search puts skills whose name matches first, and says why the others match.
- A search inside a shelf or a set says how many more there are in the whole library, one key away on `ctrl+l`.
- Books show how far a skill was checked by their height: listed, reviewed or verified.
- Enter on the first screen starts at a featured skill.
- Nothing moves over SSH, with `NO_COLOR`, or with `AI_AGENT_SKILLS_NO_MOTION` set.

### Fixed
- Terminals with full color showed only 16 colors.
- The browser ends when its terminal window is closed. It used to keep running.
- A pasted text can no longer start an install.

## [5.1.0] - 2026-12-21

### Changed
- The terminal browser opens on a bookcase: a shelf for each work area and a book for each skill. Books light up as you type or choose a set, and the ones you have installed are marked.
- Enter on a book opens it next to the rest of its shelf. Esc goes back one step at a time, to the bookcase and then out.
- The list and the open skill stand on surfaces mixed from your terminal's own background, in place of boxes.
- Sets are in one menu, on `f` in the list and `ctrl+s` anywhere else. `F` no longer goes to the previous set.
- While you search, each shelf above the list shows how many matches it has.

## [5.0.0] - 2026-12-21

### Changed
- The code moved from two large files into small ES modules under `src/`, with one file per command.
- Node 22 or newer is required.
- The terminal browser is new. Search as you type, filter by shelf or set, and read a skill next to the list. It follows your terminal's light or dark background and works with the mouse. It is built with [tui](https://github.com/vercel-labs/tui).
- Installing from the browser no longer closes it.
- YAML is the only dependency left. `npm audit` reports no known vulnerabilities.
- An unknown agent name now stops with an error. Install, sync and uninstall used to act on Claude Code's skills instead.
- The `mktg` collection matches marketing-cli 0.9.0: 33 skills that no longer exist upstream are gone and 8 new ones are in.

- `check` compares each installed skill with its source. It used to report what was installed without comparing anything.
- `validate` checks the whole library when you run it inside one.
- Options that do not exist, options without their value and extra arguments stop a command. They used to be ignored, so `uninstall pdf --dryrun` removed the skill.
- Installs follow the agent you choose with `config`.
- Output that goes to a file or a pipe has no color codes, and `NO_COLOR` is respected.

### Security
- A skill folder that this CLI did not install is left alone by `install` and `sync`. Use `--force` to replace it.
- A skill's name can no longer lead outside the skills folder, or stand for the whole folder.
- Links in a downloaded repository are not followed out of it, and a shared library cannot install files from your computer.
- An update is prepared next to the installed skill and then swapped in, so a failure halfway keeps what you had.

### Fixed
- Commands that fail now exit with an error code. Installing, syncing, removing or reading about a skill that does not exist used to exit as if it had worked.
- A sync that fails keeps the installed skill. It used to delete it.
- A Git password stored in a source URL no longer appears in error messages.
- `init-library --dry-run` no longer creates the folder, and works with `--import`.
- `curate` with nothing to change says so. `add` keeps the tags and labels you give it. `vendor` and `catalog` respect `--feature` and `--ref`.
- Installing one skill to two agents counts it once.
- Letters that are shortcuts can be typed in the terminal browser's text fields.
- Opening a link from the terminal browser works on Windows and Linux.
- Installing a collection downloads each repository once. It used to clone the repository again for every skill.
- A failed download no longer leaves a temporary folder behind.
- `doctor` counted every check twice in its text output.
- The value after `--ref` is no longer mistaken for a skill name.
- The `llm-application-dev` example no longer uses a retired Claude model. Thanks to kasparovabi.
- The first use of `--collection` in your own library creates the collection. The guides described this, but it failed.
- `curate --category` works.
- A skill whose name is a title, such as "My Skill", gets a folder name that the other commands accept.
- A skill without a license is recorded as "Not stated" instead of MIT. The licenses of `figma`, `figma-implement-design`, `linear`, `security-best-practices` and `ask-questions-if-underspecified` are corrected.
- `swift-concurrency` and `ios-simulator-skill` point at the folders their repositories use now.

### Added
- The terminal browser shows each skill's `SKILL.md`, loaded from its author's repository, and warns about lines that look like prompt injection.
- The terminal browser can install a whole set, install for any agent, and copy the install command.
- Three new collections: `pstack` (58 skills), `emil-kowalski` (22) and `matt-pocock` (30).
- `--agent rovo` installs for the Rovo CLI. Thanks to sraizada42.
- `--force` for installs, `--flag=value`, and `--help` after any command.
- License notices for the bundled work of other people, in `THIRD_PARTY_LICENSES.md`.
- `npm run check:upstreams` confirms that every cataloged skill still exists upstream. It runs weekly on GitHub.

## [4.3.2] - 2026-05-05

### Changed
- Synced the marketing skills. The `mktg` collection has 53 skills.
- `figma-implement-design` replaces `frontend-skill`, which was retired upstream.

## [4.3.1] - 2026-05-03

### Added
- Synced the upstream marketing-cli pack to `marketing-cli@0.5.4`. The `mktg` collection now ships 51 skills, with `mktg-setup` (first-run setup wizard), `postiz` (30+ social provider scheduling), `mktg-x` (authenticated X reader), `firecrawl` (web scraping and search), and `summarize` (text TL;DR) added to the catalog.

### Changed
- Renamed the upstream marketing pack source from `MoizIbnYousaf/mktg` to `MoizIbnYousaf/marketing-cli` across catalog metadata, install sources, and source URLs.
- Refreshed README and `WORK_AREAS.md` so the bundled library stats (115 skills, 17 house copies, 98 cataloged upstream) reflect the synced catalog.

## [4.3.0] - 2026-04-13

### Added
- Private-library bootstrap and import flows built into the normal workspace system, including current-directory `init-library`, custom shelves, and bulk import.
- Better import reporting with invalid-name skips, duplicate reporting, fallback-to-`workflow` visibility, and stronger JSON summaries.
- A new `marketing` shelf in the bundled library plus the upstream `mktg` marketing pack from `MoizIbnYousaf/marketing-cli`, with `mktg` and `marketing-cli` shortcut installs.

### Changed
- Improved private-library import quality with stronger auto-classification, better default `whyHere` notes, and steadier branch grouping for imported skills.
- Updated README, workflow docs, and release notes so the published surface matches the 4.3.0 package state.

### Fixed
- Stopped invalid private-only skill names from aborting whole import batches.
- Kept local/private imported skills readable across preview, info, install, and TUI flows without synthesizing bogus upstream URLs.

## [4.2.0] - 2026-03-31

### Added
- Remote shared-library installs that detect managed workspaces, expose parseable `--list` and `--dry-run` output, and resolve house copies plus upstream picks from one install flow.
- Authored workflow skills for `audit-library-health`, `browse-and-evaluate`, `build-workspace-docs`, `migrate-skills-between-libraries`, `review-a-skill`, and `update-installed-skills`.
- Wider machine-readable command support with JSON schemas, stdin mutation input, field masks, pagination, and dry-run coverage across more workflows.

### Changed
- Refined the shared-library story around team curation, shelf-first browsing, and a stronger "for your agent" handoff protocol.
- Tightened remote install errors and dry-run plans so non-interactive use stays predictable and actionable.
- Updated the README and curator-facing docs so the public surface matches the 4.2.0 library-manager state.

### Fixed
- Corrected shared-library dependency resolution so house copies install from the library while upstream entries keep their own recorded source.
- Hardened preview and install surfaces against suspicious content and invalid path-style inputs.
- Preserved workspace installs after workspace moves and improved unavailable-source messaging when a shared library can no longer be found.

## [4.0.0] - 2026-03-27

### Added
- Managed workspace mode with `.ai-agent-skills/config.json` and `init-library` scaffolding.
- The `add` command for bringing bundled picks, upstream repo skills, and house copies into a workspace library.
- The `build-docs` command for regenerating workspace `README.md` and `WORK_AREAS.md`.
- Dependency-aware catalog installs with `requires` and `--no-deps`.
- A shared install-state index used by the CLI and TUI.
- An `Installed` top-level TUI view and an empty-workspace onboarding state.
- Authored workflow guides for starting a library, adding upstream skills, making house copies, organizing shelves, and refreshing installs.

### Changed
- Promoted `sync` to the primary refresh command and kept `update` as a compatibility alias.
- Routed CLI and TUI library reads through active library resolution, so commands now follow bundled mode or workspace mode based on the current directory.
- Reframed the README and package surface around `ai-agent-skills` as a library manager, not only the bundled curated library.
- Split the README quick start into bundled-library and managed-workspace flows.

### Fixed
- Restored installed workspace catalog skills after workspace moves when commands run inside the relocated workspace.
- Tightened the npm publish surface so only workflow docs ship from `docs/`.
- Enforced duplicate-dependency validation for `requires`.
- Preserved explicit GitHub refs when cataloged upstream skills are stored as install metadata.

## [3.4.3] - 2026-03-21

### Changed
- Changed the default TUI opening view back to the boxed shelf and source grid so `ai-agent-skills` lands directly on the card-based library browser instead of the poster-text lead view.
- Restored the focused home inspector under the grid so the opening screen keeps the richer shelf/source preview while staying in the boxed layout.

### Removed
- Removed the temporary poster-home renderer and its compact-visibility helper now that the boxed library view is the default again.

## [3.4.2] - 2026-03-21

### Changed
- Tightened the TUI home into a stronger shelf-first poster layout with one dominant lead shelf or source and quieter neighboring picks below it.
- Replaced the last internal `atlas` wording in the TUI with consistent `library`, `shelves`, and `sources` language.

### Fixed
- Fixed TUI boot so the library opens from the top of the terminal pane instead of landing partway down the first screen.
- Removed the startup/loading card from the initial TUI frame so the first visible render is the actual library, not a boot placeholder.

## [3.4.1] - 2026-03-21

### Changed
- Simplified the TUI to the two real browse modes, `Shelves` and `Sources`, so the library opens directly into the taxonomy instead of a separate home summary.
- Renamed the overlapping frontend lanes to `Frontend (Anthropic)` and `Frontend (OpenAI)` so the publisher distinction is obvious while browsing.
- Tightened shelf and source cards with more editorial copy and less filler metadata so the first scan feels more like a library and less like a dashboard.
- Restored the README note that this repo launched before `skills.sh` and began as a universal installer before becoming a personal curated library.

### Fixed
- Corrected the source card footer pluralization in the TUI (`shelves`, not `shelfs`).

## [3.4.0] - 2026-03-21

### Added
- Added a first-class `curate` command for editing shelf placement, editorial notes, tags, labels, trust, verification state, and removals without hand-editing `skills.json`.
- Added a shared catalog mutation engine so CLI cataloging, curator edits, vendoring, and generated docs all run through the same validation and write path.
- Added generated-doc rendering with drift checks for `README.md` and `WORK_AREAS.md`, plus an internal `render:docs` maintenance script.
- Added a TUI curator loop with inline overlays for reviewing the library, editing the focused skill, and adding new upstream picks from GitHub repos.

### Changed
- Locked normal intake to upstream-only behavior: `catalog` now accepts GitHub repos, requires full shelf placement, and refuses partial or blank editorial entries.
- Tightened `vendor` into the explicit house-copy path, with the same editorial metadata requirements as the upstream catalog flow.
- Renamed the two overlapping frontend lanes so they read by publisher: `Frontend (Anthropic)` and `Frontend (OpenAI)`.
- Simplified the TUI to the two real browse modes, `Shelves` and `Sources`, with the old home summary removed from the top-level navigation.
- Rewrote shelf and source lane cards with more editorial copy and less generic metadata filler so the first scan reads like a curated library, not a utility dashboard.
- Synced the README and work-area map from the catalog so shelf counts and tables stop drifting.
- Restored the README note that this repo launched before `skills.sh` and started life as a universal installer before becoming a personal skills library.

### Removed
- Removed `figma-implement-design` from the curated library and the frontend shelf.

## [3.3.0] - 2026-03-21

### Changed
- Reworked the TUI home into a poster-style shelf browser with one dominant lead block, quieter neighboring shelves, and calmer chrome across the header, tabs, and footer.
- Reordered skill detail screens so the editorial note leads before install actions, with provenance and neighboring shelf picks kept visible without crowding the first frame.
- Polished `list` and `info` so the CLI reads like the same curated library as the TUI instead of a diagnostic catalog dump.

### Fixed
- Restored bundled `SKILL.md` loading in the TUI catalog so vendored skills can actually show real preview content again.
- Tightened the publish surface with an explicit npm `files` allowlist so temporary live-test reports and other local artifacts do not leak into the package tarball.

## [3.2.0] - 2026-03-21

### Added
- Added explicit `tier`, `distribution`, `notes`, and `labels` support to the catalog model.
- Added three new OpenAI skills: `figma-implement-design`, `security-best-practices`, and `notion-spec-to-implementation`.
- Added regression coverage for nested upstream installs, update-after-install, sparse upstream dry runs, and explicit tier metadata.
- Added a no-mock live verification suite that clones real upstream repos, captures raw source snapshots, exercises install/update/uninstall flows, and smoke-tests the TUI through a PTY.

### Changed
- Reframed the library around 10 shelves and rebuilt the collections around the current catalog.
- Normalized upstream install sources to exact repo subpaths so single-skill installs can use sparse checkout.
- Redesigned the CLI list output and TUI home around the bookshelf model instead of a flat catalog view.
- Rewrote the README, work-area map, and changelog to match the current two-tier architecture.
- Bumped the package and catalog version to `3.2.0`.

### Fixed
- Fixed nested upstream installs for cataloged skills such as `frontend-skill`, `shadcn`, and `emil-design-eng`.
- Fixed upstream installs so `update` works immediately after install with normalized `.skill-meta.json` metadata.
- Fixed TUI scope installs so upstream skills install correctly in both global and project scopes.
- Fixed project-scope lifecycle commands so `list --installed`, `update`, and `uninstall` now work against `.agents/skills/`, not only legacy agent targets.
- Fixed `preview` so upstream skills no longer print a false "not found" error before showing the fallback preview.
- Fixed root-skill renaming so local root skills keep their frontmatter name instead of inheriting a temp directory name.
- Fixed the TUI skill screen so upstream skills without bundled markdown no longer crash when opened from search.

## [3.1.0] - 2026-03-21

### Added
- Introduced the two-tier library model: house copies plus cataloged upstream skills.
- Added the `catalog` command for curating skills from GitHub repos without vendoring them.
- Added the React + Ink terminal browser and the curation atlas in `tui/`.
- Added validation for folder parity, schema integrity, and catalog totals.

### Changed
- Reduced the library from the older 48-skill set to a tighter curated shelf of 33 skills.
- Shifted the product from a generic installer toward an editorial library with provenance, trust, and `whyHere` notes.
- Moved the default install model to two scopes: global and project.

### Fixed
- Hardened install paths against traversal and unsafe name handling.
- Improved source parsing across GitHub shorthand, full URLs, local paths, and `@skill` filters.

## [1.9.2] - 2026-01-23

### Added
- `best-practices` skill to the registry.

## [1.9.1] - 2026-01-17

### Fixed
- Hardened git URL installs with validation, safer temp directories, and cleaner metadata handling.
- Added support for `ssh://` git URLs and corrected bin script paths.

## [1.9.0] - 2026-01-16

### Added
- Imported Vercel and Expo skills.
- Added framework tags for filtering.

### Fixed
- Added missing `SKILL.md` files for the imported Vercel and Expo entries.

## [1.8.0] - 2026-01-12

### Added
- Gemini CLI support with `--agent gemini` and install path `~/.gemini/skills/`.

### Changed
- Support expanded to 11 major agents.
- Updated README and package metadata for Gemini CLI support.

## [1.7.0] - 2026-01-04

### Fixed
- Improved metadata handling for sourced skills.
- Corrected the OpenCode path and related install messaging.

## [1.6.2] - 2026-01-01

### Changed
- Aligned help text and README copy with all-agent installs as the default behavior.

## [1.6.1] - 2026-01-01

### Added
- `ask-questions-if-underspecified` skill.

### Changed
- `install` now targets all supported agents by default.

## [1.6.0] - 2025-12-26

### Added
- Multi-agent operations with repeated or comma-separated `--agent` flags.

## [1.2.3] - 2025-12-26

### Fixed
- Corrected the OpenCode path from `skills` to `skill`.
- Removed the private `xreply` skill and cleaned related help text.

## [1.2.2] - 2025-12-25

### Fixed
- Added Windows path support.
- Hardened install and publish behavior before npm release.

## [1.2.1] - 2025-12-25

### Fixed
- Allowed installs where the repo root itself is the skill.

## [1.2.0] - 2025-12-20

### Added
- Interactive `browse` command.
- Install support from GitHub repos and local paths.

## [1.1.1] - 2025-12-20

### Added
- `doc-coauthoring` skill from Anthropic.

## [1.1.0] - 2025-12-20

### Added
- `--dry-run` mode to preview installs.
- Config file support through `~/.agent-skills.json`.
- Update notifications and `update --all`.
- Category filtering, tag search, and typo suggestions.
- `config` command and expanded validation tests.

### Changed
- Node.js 14+ became an explicit requirement.
- CLI output improved around skill size and help text.

### Fixed
- Better JSON and file-operation error handling.
- Partial installs are now cleaned up on failure.

### Security
- Blocked path traversal patterns in skill names.
- Enforced a 50 MB skill size limit during copy operations.

## [1.0.8] - 2025-12-20

### Added
- `uninstall` command.
- `update` command.
- `list --installed` flag.
- Letta agent support.
- Command aliases: `add`, `remove`, `rm`, `find`, `show`, `upgrade`.

### Fixed
- Description truncation only adds `...` when needed.

## [1.0.7] - 2025-12-19

### Added
- Credits and attribution section in the README.
- npm downloads badge.
- Full skill listing in the README.

### Fixed
- `--agent` flag parsing.
- Codex agent support.

## [1.0.6] - 2025-12-18

### Added
- 15 new skills from the ComposioHQ ecosystem:
  - `artifacts-builder`
  - `changelog-generator`
  - `competitive-ads-extractor`
  - `content-research-writer`
  - `developer-growth-analysis`
  - `domain-name-brainstormer`
  - `file-organizer`
  - `image-enhancer`
  - `invoice-organizer`
  - `lead-research-assistant`
  - `meeting-insights-analyzer`
  - `raffle-winner-picker`
  - `slack-gif-creator`
  - `theme-factory`
  - `video-downloader`
- Cross-link to the Awesome Agent Skills repository.

## [1.0.5] - 2025-12-18

### Fixed
- VS Code install message now correctly shows `.github/skills/`.

## [1.0.4] - 2025-12-18

### Fixed
- VS Code path corrected to `.github/skills/` from `.vscode/`.

## [1.0.3] - 2025-12-18

### Added
- `job-application` skill.

## [1.0.2] - 2025-12-18

### Added
- Multi-agent support with `--agent`.
- Support for Claude Code, Cursor, Amp, VS Code, Goose, OpenCode, and portable installs.

## [1.0.1] - 2025-12-18

### Added
- `qa-regression` skill.
- `jira-issues` skill.
- GitHub issue templates and PR templates.
- CI validation workflow.
- Funding configuration.

## [1.0.0] - 2025-12-17

### Added
- Initial release with 20 curated skills.
- NPX installer: `npx ai-agent-skills install <name>`.
- Skills from Anthropic's official examples.
- Core document skills: `pdf`, `xlsx`, `docx`, `pptx`.
- Development skills including `frontend-design`, `mcp-builder`, and `skill-creator`.
- Creative skills including `canvas-design` and `algorithmic-art`.
