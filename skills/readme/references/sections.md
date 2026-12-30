# README sections

What each section must contain, in order. Leave a section out when the project
has nothing true to put in it, and never pad one with generic advice. Section
names can follow the project's own conventions.

## Contents

1. Title and overview
2. Tech stack
3. Prerequisites
4. Getting started
5. Architecture
6. Configuration and environment variables
7. Commands
8. Testing
9. Deployment
10. Troubleshooting
11. Contributing and license

## 1. Title and overview

- The project's name, then two or three sentences: what it does and who it is
  for. A reader decides here whether to keep reading.
- Three to six key features, as things a user can do, not technologies.
- A table of contents when the README passes roughly 200 lines.
- Badges only if the project already has working ones.

## 2. Tech stack

One line per major technology with the version the project pins: language,
framework, frontend, database, background work, cache, styling, deployment
target. Read versions from the manifest and lock files, not from memory.

## 3. Prerequisites

Everything that must be installed before the first command, with minimum
versions and how the project expects them managed (a version file, a
toolchain manager, Docker). Include accounts or credentials a developer needs
and mark which are optional for local work.

## 4. Getting started

A numbered path from a fresh machine to the running app:

1. Clone.
2. Install dependencies, once per package manager the project uses.
3. Configure: which example file to copy and a table of the variables to set.
4. Prepare data stores: start them, create, migrate, seed.
5. Start the app, with the command the project itself uses, and the URL or
   output that shows it worked.

Every step is a copy-pasteable command followed by one line on what it does.
Show expected output where a reader could not otherwise tell success from
failure. Give the manual alternative when one command hides several processes.

## 5. Architecture

The section to go deepest on. A new developer should be able to find where a
change belongs after reading it.

- **Directory structure:** a tree of the real top levels with a comment on
  each. Describe what lives there, not what the folder is called.
- **Request or data lifecycle:** numbered steps from an input to its result,
  naming the actual files and modules it passes through.
- **Data flow:** a small text diagram when the flow crosses processes or
  services.
- **Key components:** one short block per subsystem, such as authentication,
  background work, the frontend integration, external services. Name its
  entry file and the rule a maintainer must not break.
- **Data model:** tables or collections with their important fields, keys and
  relations, read from the schema or migrations.

## 6. Configuration and environment variables

- A **required** table: variable, what it controls, how to obtain it.
- An **optional** table: variable, what it controls, default.
- How secrets are stored and edited in this project, and how code reads them.
- Example values per environment where they differ.

List only variables the code or config actually reads. Use obviously fake
example values. Never copy a real secret, key or token into the README.

## 7. Commands

A table of the commands a developer runs: start, console or shell, database
tasks, lint, format, build, test. Take them from the package manifest, task
runner, `bin/` and CI config, and use the project's own package manager in
every example.

## 8. Testing

- How to run everything, one file, and one test by name.
- How to run slower suites such as browser or integration tests, and coverage.
- The layout of the test directories.
- One short real-style example per test framework the project uses, so a new
  test matches the existing ones.

## 9. Deployment

Document the platform the project is actually set up for, found from its
config files, in the order someone would do it: first-time setup, deploy,
migrate, roll back, read logs, open a console. Say where the configuration
lives. Cover a second platform only when the repository has config for it.

When there is no deployment config, say so, describe a container-based route
in general terms, and mark it as a suggestion that has not been run.

## 10. Troubleshooting

Entries in a fixed shape: the error text as it appears, then the fix as
commands. Cover the failures this project is prone to: data store connection,
pending migrations, dependency builds, secrets mismatch, asset or bundler
builds, background workers not running. Prefer problems visible in the
project's issues, CI config or setup scripts over generic ones.

## 11. Contributing and license

Include contributing notes for an open source or team project: branch and
commit conventions, how to run checks before a pull request, where to ask.
State the license only as the repository's license file states it.
