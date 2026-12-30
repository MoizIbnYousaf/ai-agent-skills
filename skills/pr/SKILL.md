---
name: pr
description: "Write a concise PR body and publish supporting evidence (demos, screenshots, verification reports, and review summaries) to the PR's Artifacts tab with gh pr-artifact. Use when opening, updating, or documenting a pull request."
metadata:
  credits:
    skill: show-me
    author: Dex Horthy
    organisation: Humanlayer
    url: "https://github.com/humanlayer/skills/blob/main/plugins/show-me/skills/show-me/SKILL.md"
---

Use this template for writing the PR body:

```markdown
## Summary

<diagram, diff-sketch, or tree>

## Evidence

- **Artifacts:** `verification-report` (and `ui-walkthrough` when visual) on the PR Artifacts tab, associated with `<full-head-sha>`
- **Before:** <one-line summary or failing check>
  **After:** <one-line summary or passing check>

## Merge Danger

**Door:** <one-way or two-way>

<optional: description>

**Blast Radius:** <one-word description>

<optional: potential ramifications of merge>
```

## Sections

Skip all preambles and keep prose brief. Use the user's domain language from `GLOSSARY.md`.

### Summary

Pick the smallest view that makes the key point clear.

- Show logic or an algorithm as pseudocode:

```text
on(save)
  if content is unchanged
    return cached result
  write new content
  return fresh result
```

- Show runtime control flow as a call tree:

```text
submitForm
  createSession
    persistPrompt
    launchAgent
  navigateToSession
```

- Show UI structure as a component tree, including state and module boundaries that matter:

```text
<SessionPage> (apps/example/src/routes/session.tsx)
  useSessionEvents()
  <SessionToolbar>
    <RunSkillButton> (packages/ui)
```

- Show file responsibility or a broad refactor as a shallow file tree:

```text
src/
├── commands/       # parses user actions
├── sessions/       # owns session state
└── transport/      # sends API requests
```

- Show component interaction, control flow, or data flow with Mermaid:

```mermaid
sequenceDiagram
    participant User
    participant UI
    participant Daemon
    User->>UI: choose command
    UI->>Daemon: send expanded prompt
    Daemon-->>UI: stream result
```

- Use `diff` when the point is what changes and the surrounding shape already exists. Match the diff shape to the topic.

For a component change:

```diff
 <SessionPage>
   useSessionEvents()
   <SessionToolbar>
+    <RunSkillButton />
   <SessionTimeline>
+    <SkillResultCard />
```

For a file-layout change:

```diff
 src/
 ├── commands/
+│   └── show-me.ts       # expands the slash command
 ├── sessions/
-└── transport.ts
+└── transport/
+    ├── client.ts
+    └── stream.ts
```

For a call-tree or call-stack change:

```diff
 submitForm
   createSession
     persistPrompt
+    expandSkillMention
     launchAgent
-  navigateToSession
+  navigateToSession
+    subscribeToEvents
```

For a state or control-flow change:

```diff
 on(save)
-  write content
+  if content is unchanged
+    return cached result
+  write new content
+  invalidate cache
```

- Show the whole block when most of it is new, when omitted context would hide ownership or order, or when the user needs a copyable target shape:

```ts
function expandSkill(command: string): string {
  const skillName = command.slice(1);
  return `use the ${skillName} skill`;
}
```

#### Guidance

Place each visual next to the short text it supports. Keep only the calls, files, props, states, and boundaries needed to answer the user's current question or the options to resolve the current discussion point.

You may use one of these, you may use several, it is unlikely you will use all of them. Use your judgement and don't overwhelm the user.

### Evidence

Keep the PR description short and publish detailed evidence to the PR's **Artifacts** tab with `gh pr-artifact` (see [`gh-pr-artifact`](../gh-pr-artifact/SKILL.md) for the full CLI, attachment, and failure-handling rules):

- **What goes in Artifacts:** verification reports (test runs, before/after output, benchmark or replay tables), before/after screenshots, recordings (`--attach`), rendered HTML reports (`.html`), architecture walkthroughs, and code review summaries.
- **Stable names & commit association:** publish under predictable names (`verification-report`, `ui-walkthrough`, `code-review`) and pass `--commit <full-40-char-head-sha>` so reviewers know the exact commit each artifact proves:

```sh
gh pr-artifact publish <PR-number-or-URL> --repo OWNER/REPO \
  --name verification-report --commit <full-head-sha> \
  --body-file report.md

# Rendered HTML report (embedded_html):
gh pr-artifact publish <PR-number-or-URL> --repo OWNER/REPO \
  --name visual-report --commit <full-head-sha> \
  --body-file report.html
```

- **Media & HTML:** attach screenshots (PNG/JPG/GIF/WebP/SVG) and videos (MP4/MOV/WebM) to Markdown reports with `--attach <path>` (uploaded privately to the target repository, never committed to git or hosted publicly). Publish standalone `.html` files when rendered tables, diffs, charts, or visual comparisons communicate better than plain Markdown.
- **Private data stays out:** everyone who can read the repository can read an artifact. Leave out secrets, customer data and personal data.
- **Keep machine-parsed CI comments intact:** when a repository's merge or release gate parses CI run records from PR or commit comments, keep posting those gate comments as that repository requires.
- **Fallback:** if `gh pr-artifact` is unavailable or Pull Request Artifacts are not enabled on the host/repository, note that under **Evidence** and keep concise evidence in the PR body.

Screenshots and recordings are S-tier when the change is visual; execution-based before/after output is A-tier for backend or logic changes.

### Merge Danger

Describe whether it's a one-way or two-way door. You can walk back through two-way doors, but not one-way doors. A PR that is cheap to roll back is lower risk. Changes that involve destructive actions or hard-to-reverse decisions are one-way doors.

The blast radius is the potential impact or scope of the changes introduced by this PR. Consider all possibilities. Examples are layout shift, breakages for consumers, mobile responsiveness, etc.
