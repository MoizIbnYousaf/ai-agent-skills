# Contributing

Bug reports and fixes are welcome. Say what you ran, what you expected and what happened, with the version (`npx ai-agent-skills version`) and your system. [AGENTS.md](./AGENTS.md) explains the code and the checks a change has to pass.

New skills are usually turned down. This is a set of skills I like, so read [CURATION.md](./CURATION.md) before you suggest one. If it fits:

1. Open an issue first and say why the skill belongs here.
2. Add one entry to the catalog, and no copied files. The skill installs from its author's repository. Do it with the program in your clone, set up as in [AGENTS.md](./AGENTS.md); the one from npm does not edit this repository.

   ```bash
   blood run -- add <owner>/<repo> --skill <name> --area <shelf> --branch <group> --why "<what it adds here>"
   ```

3. Keep the author, the source and the license as the author states them.

You do not need to be in this library for people to install your skills. `npx ai-agent-skills install <owner>/<repo>` works with any public repository, and `init-library` makes a library of your own.


### Adding an original portable skill

Write the skill in `skills/<name>/SKILL.md` with a top-level `name`, `description`, `author` and `license`. Include its license and, for an explicit-only workflow, both host invocation controls. Keep private machine context, credentials, proprietary work and host-specific integration outside this public library. Link to existing skills rather than duplicating them.

Use the repository's program to register the authored skill at its canonical path, with a dry-run first:

```sh
export AI_AGENT_SKILLS_ROOT="$PWD"
blood run -- add ./skills/<name> --area workflow --branch Planning --why "Explain what distinct outcome this skill owns." --dry-run
blood run -- add ./skills/<name> --area workflow --branch Planning --why "Explain what distinct outcome this skill owns."
blood run -- validate
node --test test/plugin.test.js
```

Review the generated catalog and docs, verify provenance, bump the version using `scripts/set-version.sh`, update the changelog, and test the actual host discovery before release. Package installation and machine-specific configuration are downstream concerns; do not add duplicate installers to skills.
