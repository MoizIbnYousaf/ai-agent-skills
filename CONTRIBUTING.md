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
