# Claude Opus 5.6 implementation notes

Use this reference when the handoff involves a migration, an agent harness or an
application that calls the API. Claude Code handles these settings itself. The
identifiers below describe API requests. They do not set a host default or authorize
a call, a migration or a paid test.

## Moving from Opus 5.5

Set the model ID to `claude-opus-5-6`. Thinking, effort and tool choice settings
carry over. Check these first, because a request that worked can fail:

| Check | What happens on Opus 5.6 | What to do |
| --- | --- | --- |
| Data retention | It needs 30-day retention unless the organization is eligible for zero retention. Otherwise a 400 error, or 403 on Google-managed Google Cloud. | Ask the owner which arrangement applies before moving traffic. |
| History | Changing the system prompt, the tools or an earlier message before a returned thinking block is a 400 error by default. | Keep conversations append-only. Send every thinking block back unchanged, empty ones included. Apply prompt and tool changes to new conversations. |
| Structured output and strict tools | A response can end with `schema_enforcement_failed`. | Read `stop_reason` before parsing. Use JSON only at `end_turn` and run tools only at `tool_use`. Discard a failed output and retry a limited number of times. |
| Schemas | Most keywords outside JSON Schema, such as `nullable`, are a 400 error. | Remove or replace them. Allow `null` for a value the source may lack. |
| Computer use on Amazon Bedrock | `computer_20251124` is rejected. | Move to `computer_toolset_20260801` and update the loop. |
| Fast mode, long batch output, MCP server names | Fast mode can be unavailable, the 300k batch output header has no effect, and names such as `localhost:8080` fail. | Check each one that the application uses. |
| Switching models | No other model reads its thinking blocks, including after a fallback. | Keep sending the full history. |

From a model before Opus 5.5, follow Anthropic's migration guide. Thinking cannot be
turned off, and sampling parameters, thinking budgets, prefill and forced tool use return
errors. Remove any request to write out reasoning in the reply. It can be refused.

Compare the unchanged prompt on both models before editing it (library block 22).

## Settings for a harness

- **Effort.** `output_config.effort` defaults to `medium`. Test several levels, `low`
  included, on the application's own tasks.
- **Output limit.** Thinking counts toward `max_tokens` even when it is not returned. For
  agentic coding use 128,000 and stream the response.
- **Compaction.** Summaries are longer than on Opus 5.5. Allow at least 16,000 output
  tokens, or 64,000 at `xhigh` or `max`. With less, a summary can be missing with no error.
- **Cache.** If commands often run longer than five minutes, compare the 1-hour cache. It
  cut the cost of such tasks by 20 to 25 percent in Anthropic's testing, and its writes
  cost more.
- **Tool results.** Context editing clears old results without a warning to the model.
  Have the agent save what it needs.
- **What users see.** Short updates between tool calls arrive as `text`. Longer ones arrive
  as `thinking` blocks, empty unless `thinking.display` is `"updates"` (beta header
  `thinking-display-updates-2026-08-18`) or `"summarized"`. A thinking summary arrives
  only when its block ends. For a running count, use the beta header
  `thinking-token-count-2026-05-13`.
- **System message after tool results.** Open with a line that introduces the text, or the
  model may ignore it.
- **Refusals.** Check for `stop_reason: "refusal"`. Work on biology, security, cryptography
  and LLM development can be declined, sometimes when it is harmless. Claude Code usually
  switches to another model and carries on. Report a mistaken block there with `/feedback`.
- **Time.** The API tells the model its own writing speed, and it can estimate how long a
  task will take. The estimate is rough and assumes that the model does the work. If people
  will do it, say so.

## Texts for specific problems

Add one only when the application shows the problem. Block 35 has the texts for research
and for detailed written work.

**Slow commands.** Send this as a system message when a command takes longer than 15
seconds, at most once a minute, and leave it in the history. It cut average time by about
15 percent and raised cost slightly. In the system prompt it helps less, about 8 percent.

> One of your commands was slow. From now on, make slow commands finish sooner. Still run
> every test and check you normally would, just as often, including the slow ones. Split
> slow commands, such as test suites, into parts that don't depend on each other and run
> them at the same time in one tool call. When you write a script to check or measure
> something, make it finish in about a minute, unless you need a longer run to get a
> reliable answer. Don't save time in a way that could overload the computer, damage the
> user's project, or make the results less reliable. Before deleting something you didn't
> create, look at what it contains, and ask first if it holds anything the user didn't
> mention. Still ask for authorization when you normally would, and keep working if the
> user asked you to.

**A strict word or character limit.** Replies can run slightly over.

> When you're given a maximum word or character count, by the user or in these
> instructions, aim for about 70% of it, because your replies come out longer than you
> estimate. When you edit the user's own text or write a piece for a form or application,
> stay just under the limit instead. A limit given with one request covers only that reply,
> and one set for the whole conversation holds for later replies until the user asks for
> something longer. Go over a limit rather than leave out safety information.

**An answer that is only a number**, at `low` or `medium` effort.

> Before you give a number, work the calculation out step by step, in your thinking or with
> a tool, even when the user asks for the number only.

**A quote or code block that breaks a bulleted list.**

> When a quote or code block belongs to a bullet, indent it under that bullet so the list
> stays one list.

**A refusal the conversation continues after.** The guide has a note to send as a user
message, so that the model does not call the stop a mistake. It also makes the model more
likely to leave other parts of that request unfinished.

## Anthropic documentation

Checked 2026-12-21. Recheck beta headers and limits before implementing.

- [Prompting Claude Opus 5.6](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6)
- [What's new in Claude Opus 5.6](https://platform.claude.com/docs/en/models/opus-5-6/whats-new-opus-5-6)
- [Claude Opus 5.6 migration guide](https://platform.claude.com/docs/en/models/opus-5-6/migration-guide)

For a prompt written for a model before Opus 5.5, read the Opus 5.5 prompting guide too. It
is in the same section as the Opus 5.6 one.
