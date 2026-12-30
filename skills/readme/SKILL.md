---
name: readme
description: "Write or rewrite a project's README.md so it is absurdly thorough: local setup from a fresh machine, how the system works, and how it is deployed and operated. Use when the user asks for a README, project documentation, setup or onboarding docs, or says the README is missing, thin or out of date."
---

> Adapted from Josh Pigford's readme skill (`Shpigford/skills`, MIT). See [LICENSE](LICENSE).

# README

Write the README you wish every project had. It is read by three people: a
developer getting the app running on a fresh machine, a developer trying to
understand how the system works, and whoever deploys and operates it. Serve
all three in one document.

Thorough means complete and true. Every command, path, version and variable in
the README comes from this repository. A long README with one invented command
is worse than a short one, because the reader stops trusting the rest.

## 1. Explore before writing

Read the codebase until you could set the project up yourself. Do not write
from the framework's defaults or from memory.

- **Shape:** the root layout, the language and framework (from the manifest:
  `package.json`, `pyproject.toml`, `Gemfile`, `go.mod`, `Cargo.toml` and
  similar), the entry points, and whether it is one app or a monorepo.
- **Configuration:** example environment files, config directories, how
  secrets are stored, container files, CI workflows.
- **Data:** schema or migration files, seeds, and which data stores it needs.
- **Dependencies:** pinned runtime and tool versions, lock files, and anything
  that needs a system library to build.
- **Commands:** manifest scripts, task runners, `bin/` or `scripts/`, process
  files. These are the commands the README uses, with the project's own
  package manager.
- **Deployment target:** look for the platform's config file, such as a
  `Dockerfile`, `fly.toml`, `vercel.json`, `netlify.toml`, `render.yaml`,
  `railway.json`, `Procfile`, `serverless.yml`, a Kamal `deploy.yml`,
  Terraform files or Kubernetes manifests. Document the one the project uses.
- **What already exists:** the current README, a docs folder, AGENTS.md or
  contributing notes. They hold facts and wording the owner chose.

Ask the user only for what the code cannot tell you: what the project is for
when that is not evident, real URLs or account names the README needs, and
business context that changes what to document. Otherwise keep going.

## 2. Write it

Follow [references/sections.md](references/sections.md) for the sections and
what each must contain. Read
[references/example-rails.md](references/example-rails.md) once to see the
depth to aim for. It is a worked example for one stack, so take its
thoroughness and none of its commands.

- **Go deep on architecture.** Setup steps are easy to find elsewhere. How
  this system fits together is only written down if you write it.
- **Every command is copy-pasteable**, in a fenced block with a language hint,
  followed by one line on what it does.
- **Explain why**, not just what. "Run this" teaches nothing when it fails.
- **Assume a fresh machine** and a reader who has never seen the code.
- **Use tables for reference material:** variables, commands, options.
- **Show expected output** where success is not obvious.
- **Mark what you could not confirm.** Write "not verified" beside a step you
  inferred but did not run, and list open questions at the end of your reply,
  not in the README.

When a README already exists, rewrite it in place. Keep everything in it that
is still true, including the owner's wording for what the project is. Remove
what the code contradicts and tell the user what you removed.

## 3. Check it against the repository

Before handing over, go through the draft once as the fresh-machine reader.

- Each command exists: the script is in the manifest, the file is on disk, the
  flag is real. Run the safe ones, such as install, build, lint and tests.
  Do not run anything that deploys, migrates a real database, sends messages
  or spends money.
- Each path, file name and directory in the README is in the repository.
- Each environment variable is read somewhere in the code or config.
- Versions match the manifest and lock files.
- No secret, token, private URL or personal data was copied in. Example values
  are plainly fake.
- Internal links and the table of contents resolve.

Fix what fails. Anything you could not check stays marked.

## 4. Hand over

Write the result to `README.md` at the project root, or the path the user
named. In a monorepo, write the root README as the map and give a package its
own README only when asked.

Then tell the user, briefly: what the README now covers, which commands you
ran and which you only read, what you removed from the old one, and what is
still unverified or needs their input.
