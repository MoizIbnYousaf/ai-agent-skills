---
name: meta
description: "Write or revise an agent prompt, reprompt this session, or scaffold a project for a future agent. Use for /meta, a self-contained handoff, the next message after a first version, moving a prompt or CLAUDE.md to a newer model such as Claude Opus 5.6 or GPT-6.3 Astra, or a workspace for comparing variants."
---

# /meta

Turn the user's goal into instructions another agent can use. Read the conversation
and the materials the user named. A single request with attachments can be enough.

## Choose the deliverable

- **SELF** means writing an operating prompt for this session and adopting it.
- **HANDOFF** means writing a prompt that works in a fresh session. This includes
  improving a prompt for a new model. Leave execution to the recipient.
- **FOLLOW-UP** means writing the next message to an agent that has already delivered
  a version and still has the conversation.
- **Scaffold** means building the files and checks the next agent will use. Leave
  the analysis and final product for that agent.

Ask only when missing information would change the deliverable and you cannot
resolve it from the materials. If the user is away, state reasonable assumptions.
For incompatible requirements, identify the conflict, finish the independent parts
and name the decision still needed. Keep the requested outcome intact.

Read [the library](references/library.md) before drafting. Start with block 0.
Use only the guidance that addresses a concrete risk in this task. The numbers
are for the author. A recipient should understand the result without this skill.

## Write or revise a prompt

1. **Identify the receiver.** Use the model and effort the user named or the
   destination confirms. A host name such as Codex or Claude Code does not establish
   the model.
   For an unknown model, an unreviewed version or a shared file, use the common
   guidance. Keep model choices, effort and tool access with the host.
2. **Inspect the destination and subject.** Check relevant paths, project
   instructions, actual inputs and tool availability. Use the project's tools.
   If the user supplied a sketch, screenshot or drawing, open it and pass on the file
   itself (34).
   If the agent will work elsewhere, give it a local preflight. Distinguish facts
   from assumptions. If the named path is only a fixture, explain what the real
   checkout must contain. Never include credentials.
   For a removal or migration, trace the affected callers and imports in all
   readable code, including files outside the edit scope. If a protected caller
   would break, name the dependency, caller and consequence in both the handoff
   and your message to the owner. Preserve the requested reversible change
   when it fits the edit boundary. Have the receiver apply and test it locally,
   then flag any decision needed before rollout. Respect separate limits on
   reading, editing and release.
3. **State the purpose.** Who needs the result, what will they do with it, and
   what precisely should the agent deliver? Separate the user's hypothesis from
   confirmed facts. When a recommendation is disputed or evidence might overturn
   the premise, use block 27.
4. **Define success.** Give the check and expected result for each deliverable.
   Keep required schemas, repository conventions, design constraints and examples.
   When a score, test or number decides the result, give that and leave the method
   to the receiver (30). If nothing can score the result yet, have the receiver build
   the check first. For subjective work name something the reviewer can see,
   hear or try, and say whether a quick first pass is enough (33).
5. **Set limits.** Identify the exact actions that require permission and the
   work already authorized (25). Distinguish a failed approach from a real
   restriction. A change of deliverable needs the user's agreement. If the user
   is away, preserve useful work and report the gap. If a check could reach real
   people or change live data, leave it out or put the condition before the command.
6. **Read it as the recipient.** Resolve references to missing context. Cut
   rules that do no work. Keep the task and success criteria up front, with any
   operating guidance after them.

### Updating an existing prompt

**Claude Opus 5.6.** Keep a prompt that works on Opus 5.5. Change it only for a behavior
the user has seen, such as too much testing (32), stopping at another agent's warning (31)
or reading more than the task needs (35). Remove rules that drop grammar for brevity (22).
For a CLAUDE.md, keep project facts, approvals and required checks, and put the change in
as a short rule. If the prompt was written for a model before Opus 5.5, consult
[the Opus notes](references/opus-api.md).

**GPT-6.3 Astra.** Start with the prompt in use. Identify what the application depends on and what
behavior needs to change. Try removing one broad formatting, coding-style or
frontend-design instruction at a time (22). Compare each version on the same
representative tasks at the production reasoning settings. Keep changes that
help without breaking the required output. If you cannot run the comparison,
supply a test plan and label the revision unverified.

For a migration brief, a harness or an application that calls the model, consult the
[Opus](references/opus-api.md) or [Astra](references/astra-api.md) notes. The Astra
notes also cover persistent runs and audio or video input. Put configuration in the
implementation notes only when relevant. A prompt cannot enable a runtime feature.

### SELF

Write one compact block with the role, concrete standard, scope and check for
done. Show it in a fenced block, deliver it as below, then adopt it and continue
the requested work. Save a reusable copy if requested.

### HANDOFF

Give the recipient enough information to start cold. Use absolute paths locally.
For another machine, give the root once, then relative paths. Include the relevant
fenced code excerpt or example and the commands that demonstrate success. Quote
only the details the recipient needs and may receive.

A small task can fit in a paragraph. For a longer run, organize the brief around
purpose, task, known facts, deliverables, checks, environment, time available,
stop conditions, final report and how to work. Omit empty sections. Break a
multi-day task into phases with verifiable results.

Choose the relevant instructions from the library.

- **Unattended work.** State who is away, when they return if known, where
  questions go and what to record. Use 7c for GPT-6.3 Astra or the relevant
  parts of 7 for other receivers, including an unknown one. Tell the agent to work
  through ordinary obstacles, such as an error, a failed install or a timeout. Name
  the blockers it must leave alone. Have it write its assumptions in the final report,
  with evidence for the results (5, 13). Give the time available and what happens when
  it ends. In your message to the user, name the permission prompts that could hold the
  run up while they are away.
  For a live operator with an absent owner, direct environment questions to the
  operator and preserve product decisions for the owner (4, 25).
- **Live progress.** Use 15 only for a person following a visible progress
  channel. Respect their chosen cadence and the application's output format.
- **Special cases.** Use 23 for debugging and 24 for time-sensitive research.
  Use 28 when turning private context into a message for someone else. Use 29
  when the deliverable is a code-driven animation, 33 for work people will look at,
  and 34 for drawings, screenshots, marked-up changes or an application driven by mouse.
- **Opus 5.6.** Say how much checking the task deserves (32). Leave the texts in 31 and
  35 out until the behavior shows, because each has a cost.
- **Optional tools.** Only include delegation or a fresh reviewer (8, 9) if the
  host supports it, the task permits it and the value justifies the cost. Give
  recurring agents a place for lessons when useful (10).
- **Fable 5.2.** Use the ownership sentence (26) only for a project the agent
  can reshape. A scope rule does not cancel it. Apply system prompt changes to
  new conversations. Put a change during a live conversation in its newest turn.

### FOLLOW-UP

Open the delivered version, or ask for it if you have only a description. Write a short
message for the same conversation, because the agent already has the background. If you
have not seen that conversation, do not say what was or was not said in it. Include:

- each change as the result the user wants to see, such as "readable at arm's length on
  a phone". "Improve it" gives the agent nothing to aim at (33);
- what must keep working. Point to the earlier list of checks, do not retype it, and ask
  for the result of each;
- a defect you found yourself, with where it is;
- which pages, sizes or states to go through at full size, and what to look for;
- how many rounds, and whether to keep the current version for comparison.

For a changed requirement, send a marked-up copy (34). If the conversation is gone, write
a HANDOFF.

## Build a scaffold

Preview the file tree in a short message, then create it. Include these files.

- **CLAUDE.md** opens with the precedence line in 19 and a one-sentence mission.
  Make it usable on its own. Inline the brief, constraints, deliverable paths,
  verification commands and expected results. Give absolute paths to the original
  inputs. Explain why each phase matters. Resolve conflicts with project and global
  instructions. Scope approval rules and their exceptions (25). End with open
  questions.
- **AGENTS.md** is an identical copy. Use common guidance for both readers.
- **README.md** is a short directory tree, quick start and kickoff line for the
  next agent. Keep detailed checks in the instructions or a verification script.
- **TODO.md** gives a phased checklist for analysis and execution.
- **Working folders** follow the task, for example `variants/`, `analysis/` and
  `final/`, or `research/` and `output/`.

For multiple variants, name each one in CLAUDE.md. Include a short fenced excerpt
of the actual code that distinguishes each implementation. Give the agent the
same criteria for all variants, then ask it to blend the strongest compatible
ideas into one hybrid and test it against each original. Provide the inputs,
rubric, blank scorecard, report template and verification scripts. When comparison
needs measurements, provide a minimal runnable harness. Check the harness. Leave
scores, verdicts and the final artifact empty. Record missing inputs and observed
issues as context.

## Deliver

Use the requested destination, then project conventions, then
`~/.claude/prompts/<slug>.md` for a saved prompt. Save a handoff when it will be
used later. Copy the primary prompt or scaffold kickoff line to the clipboard
when available and appropriate (`pbcopy < "file"` on macOS). Respect requests
for file-only or inline-only output. Report clipboard success only after it works.

Lead with where the result is, or a destination problem the user needs to resolve.
Mention consequential decisions, assumptions and any unverified checks. If you
used the ownership sentence in 26, tell the owner to review the diff. For work people
will look at, tell the user to plan a follow-up once they have seen the first version.
For a
scaffold, point to CLAUDE.md and TODO.md and finish with the kickoff line from
the README. Show a full handoff inline only when short or requested.

## When the task needs ideas

- **Best of all worlds.** Compare each variant honestly against the same goals.
  Combine the strongest compatible ideas into one coherent result.
- **100 ideas to one.** When breadth is the goal, explore 100 possibilities.
  Filter them against the constraints. Explain the strengths and confidence of
  the survivors and pitch one winner in 200 words.
- **Beat the baseline.** Identify what prior attempts failed to solve and how
  to test a substantial improvement.
- **Retry a failure.** Take a task an earlier model could not finish. Reuse its prompt,
  attach the original picture or data, and say how the result will be checked.

Keep conclusions and evidence in the output. Leave private reasoning out.
