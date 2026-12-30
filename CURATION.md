# Curation Guide

This is a set of skills I like. It is a personal list, not a ranking or an endorsement.

I am not trying to mirror every agent skill on the internet. I want a strong set of skills I would actually keep on a machine, recommend, and keep improving.
Most of them come from other repos, so curation here is as much about provenance and trust as it is about the skill text.

## What I Care About

I want skills here to be:

- genuinely useful in real work
- clear enough that an agent can follow them well
- reusable across more than one project
- good enough to beat a generic prompt
- worth maintaining

If a skill does not clear that bar, I leave it out. A skill that is fine but does not add much stays out too.

It also has to follow the [Agent Skills specification](https://agentskills.io/specification), with a `name` and a `description` that says when to use it.

## What Usually Does Not Belong

- weak rewrites of skills that already exist here
- novelty skills that will feel dead in a month
- skills that are so narrow they are not worth maintaining
- skills with unclear attribution or licensing
- prompt dumps pretending to be skills
- advertising for a product or a service

## How I Keep It Organized

I keep the folder structure simple and let the catalog do the sorting.

- `skills.json` is the catalog the CLI reads. An entry with a `path` is kept here, any other points at the author's own repository.
- `skills/` holds the skills of the plugin. An agent loads every folder in it, so each one has to earn its place
- `commit` says from which commit of the author a copy is
- `workArea` is the shelf and `branch` the group on it. Every skill has one of each.
- `collections` are sets that go together. A skill can be in several, or in none.
- `category`, `tags`, `source`, `sourceUrl`, `origin`, `syncMode`, `featured`, `verified`, and `trust` help with sorting and trust
- `moved` says where a skill went when its author merged it into another one or it left this library, so that the old name still leads somewhere

I do not want a deep folder tree. It makes install tooling worse and the repo harder to maintain.

## Work Areas And Collections

There are four shelves: `frontend`, `backend`, `workflow` and `agent-engineering`. The shelf comes first, the source repo second. Skills for marketing belong in [marketing-cli](https://github.com/MoizIbnYousaf/marketing-cli), and skills for one product or one platform, such as Swift, belong with their authors.

Collections are useful, but they are not meant to cover everything. Five are my own:

- `my-picks`: the fastest way to understand my taste
- `build-apps`: product work with a high interface bar
- `build-systems`: backend, architecture, MCP, and deeper engineering work
- `test-and-debug`: tests, debugging, reviews and CI cleanup
- `docs-and-research`: docs, files, research, and execution support

Four are what I use of a larger set:

- `pstack`: Lauren Tan's engineering skills from Cursor
- `emil-kowalski`: Emil Kowalski's skills for motion and interface craft
- `jakub-krehel`: Jakub Krehel's skills for building and reviewing interfaces
- `matt-pocock`: Matt Pocock's skills for planning, specs and code

Not every skill needs a collection. If something is useful but off to the side, search and tags can do the job.

## Featured And Verified

- `featured: true` means I would point people to that skill first
- `verified: true` means I have personally checked it and I am comfortable signaling more trust

Those markers should mean something. They should stay a little hard to earn.

## Trust Levels

- `listed` means the skill belongs in the library, but I am not signaling much beyond that yet
- `reviewed` means I have put a little more editorial weight behind it
- `verified` means I have personally checked it and I am comfortable standing behind it more directly

## Live, Mirrors And Snapshots

- `live` means the skill is not copied. It installs from its author's repository, so people get the current version. This is for skills that stay out of the plugin.
- `mirror` means the local copy still tracks a clean upstream counterpart closely
- `snapshot` means the author's text at one commit, even if upstream has moved. This is the normal case for a skill in the plugin
- `adapted` means the library copy is based on outside work and its text was changed here, even if only by a word
- `authored` means I maintain the skill directly here

## Credit

Every skill belongs to the person who wrote it. The entry names the author, the source and the license, and those stay as they are when I move, copy or edit a skill. If the author states no license, the entry says `Not stated`. Copies that ship with the package are also listed in [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md). If something here is yours and the credit is wrong or missing, open an issue and I will fix it.

## Keeping It True

`validate --sources` confirms that every upstream skill still exists. It runs every week. When an author removes a skill, its entry goes too. A skill that leaves or becomes part of another one gets a line in `moved`.

## Agent Support

I am keeping support focused on the major agents.

I do not want to spend time adding support for every new coding agent that launches, especially if I do not use it or do not think it will matter in six months.

If support is here, it should be worth the maintenance burden.

## Maintainer Workflow

When I add or update a skill, I try to answer these questions:

1. Is this actually good?
2. Does it belong here?
3. Which shelf and which group is it for, and does it belong in a collection?
4. Does it belong in the plugin? Every agent then carries its description in every session. If not, keep it `live`.
5. Is it good enough to feature?
6. Have I checked enough to verify it?
7. Are the author, the source and the license right?
