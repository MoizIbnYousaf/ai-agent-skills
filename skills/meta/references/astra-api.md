# GPT-6.3 Astra implementation notes

Use this reference when the requested handoff involves a migration, a long run
or media inputs. Check what the destination actually exposes. The identifiers
below describe API requests. They do not set a host default or authorize a call.

## Migrating from GPT-6.2 Astra

Inspect the existing request, saved agent and any sessions in scope. Change
`gpt-6.2-astra` to `gpt-6.3-astra`. Keep compatible tools, settings and reasoning
effort. If `reasoning.mode` is `"pro"`, remove that field and preserve its siblings.
Astra 6.3 does not support Pro or Ultrafast.

For an existing `"ultrafast"` tier, choose the intended speed or default below.
On the Agents API update the model and tier **in the same request**. Omitting
the tier retains the incompatible value.

| Surface | Model field | Fast | Default |
| --- | --- | --- | --- |
| Responses request | `model` | `service_tier: "fast"` | Omit `service_tier` to use the project default |
| Saved agent | `model` | `service_tier: "fast"` | `service_tier: "auto"` |
| Existing session | `agent.model` | `agent.service_tier: "fast"` | `agent.service_tier: null` |

A saved agent change reaches new sessions only. For an existing session, send
both settings under `agent`. For example, this update restores automatic selection.

```json
{
  "agent": {
    "model": "gpt-6.3-astra",
    "service_tier": null
  }
}
```

Test the outgoing request for each affected surface. Check the effective settings
separately for a new session and an existing one when both are in scope. Compare
the same representative inputs with the original prompt first. Change prompt
instructions separately (library block 22).

## Optional capabilities

- **Persistent reasoning.** Give the agent a measurable end state, a real time
  limit and a way to evaluate each attempt. The Responses API beta supports up
  to 24 hours. It requires `reasoning.experimental.persistent.deadline` set to
  `"24h"`, the hosted `clock` tool and no explicit `reasoning.effort`. A high or
  max effort setting is a separate option. Respect a shorter user budget. A
  deadline can yield an incomplete result. Check status and report the remaining
  work. Confirm support before combining features, particularly multi-agent
  workflows, which this beta excludes.
- **Audio.** If the receiver can access the approved recording, it can use audio
  directly. Request timestamps for relevant speech, pauses or background sounds.
  Mark interpretations separately. A transcript alone cannot verify a sound or
  vocal inflection.
- **Video.** For a supported video input, have the receiver locate the event,
  then inspect the surrounding interval with finer sampling if needed. The
  Responses API uses `video_read` for time ranges and frame rates. Ask for
  timestamps and visible evidence. If only stills are available, name the
  transitions that remain unverified. For generated motion, also see block 29.

Never infer permission to upload recordings, run a paid evaluation or change
an agent from a request to draft a prompt.

## OpenAI documentation

Checked 2026-12-11. Recheck the beta requirements before implementing.

- [Using GPT-6.3 Astra](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6.3-astra)
- [Agents API configuration](https://developers.openai.com/api/docs/guides/agents-api/configuration)
- [Persistent reasoning](https://developers.openai.com/api/docs/guides/persistent-reasoning)
- [Audio understanding](https://developers.openai.com/api/docs/guides/audio-understanding)
- [Video understanding](https://developers.openai.com/api/docs/guides/tools-video-understanding)
