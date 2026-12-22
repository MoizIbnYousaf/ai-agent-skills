import { applyConfiguredAgents, parseArgs } from './commands/args.js';
import { handlers } from './commands/handlers.js';
import { INVALID_JSON_INPUT, parseJsonInput } from './commands/payload.js';
import { resolveCommandAlias } from './commands/registry.js';
import { showHelp } from './commands/help.js';
import { installFromSource, isImplicitSourceCommand } from './install/source.js';
import { UNIVERSAL_DEFAULT_AGENTS, resolveInstallPath } from './install/targets.js';
import { getAvailableSkills, setActiveLibraryContext } from './library/active.js';
import { resolveLibraryContext } from './library/context.js';
import { AGENT_INPUT_HINT, validateAgentValue, validateParsedAgentInputs } from './security/input.js';
import {
  emitActionableError,
  error,
  finalizeJsonOutput,
  isInteractiveTerminal,
  resetOutputState,
  resolveOutputFormat,
} from './ui/output.js';

/** Parse the arguments, run one command, and flush any pending JSON output. */
export async function run(argv) {
  try {
    setActiveLibraryContext(resolveLibraryContext(process.cwd()));
    const parsed = parseArgs(argv);
    const command = resolveCommandAlias(parsed.command || '') || parsed.command;
    resetOutputState(resolveOutputFormat(parsed), command || 'help', parsed.format != null);
    applyConfiguredAgents(parsed);

    if (parsed.help) {
      showHelp();
    } else if (parsed.problem && command !== 'config') {
      fail(
        parsed.problem,
        'Run `npx ai-agent-skills help` for the commands and their options.',
        'INVALID_FLAGS',
      );
    } else if (parsed.unknownAgents.length > 0) {
      fail(
        `Unknown agent: ${parsed.unknownAgents.join(', ')}`,
        'Run `npx ai-agent-skills help` for the supported agents.',
        'UNKNOWN_AGENT',
      );
    } else {
      await dispatch(command, { argv, parsed });
    }
  } catch (cause) {
    error(cause?.message || String(cause));
    process.exitCode = 1;
  } finally {
    finalizeJsonOutput();
  }
}

async function dispatch(command, { argv, parsed }) {
  if (!command) {
    if (isInteractiveTerminal()) await handlers.browse({ parsed });
    else showHelp();
    return;
  }

  const handler = Object.hasOwn(handlers, command) ? handlers[command] : null;
  if (!handler) {
    await runUnlistedCommand(command, parsed);
    return;
  }

  // `config` takes free-form --key value pairs, so it reads argv itself.
  if (command === 'config') {
    handler({ argv });
    return;
  }

  const payload = await parseJsonInput(command, parsed);
  if (payload === INVALID_JSON_INPUT) return;

  if (acceptsInput(() => validateParsedAgentInputs(command, parsed, payload || null))) {
    await handler({ parsed, payload: payload || {} });
  }
}

/** `ai-agent-skills owner/repo` and `ai-agent-skills <skill>` both install directly. */
async function runUnlistedCommand(command, parsed) {
  if (!acceptsInput(() => validateAgentValue(command, 'source', 'identifier'))) return;

  if (isImplicitSourceCommand(command)) {
    await installFromSource(command, {
      ...parsed,
      targets: resolveInstallPath(parsed, { defaultAgents: UNIVERSAL_DEFAULT_AGENTS }),
      collectionId: parsed.collection,
    });
    return;
  }

  if (getAvailableSkills().includes(command)) {
    await handlers.install({ parsed: { ...parsed, param: command } });
    return;
  }

  error(`Unknown command: ${command}`);
  showHelp();
  process.exitCode = 1;
}

function acceptsInput(validate) {
  try {
    validate();
    return true;
  } catch (cause) {
    fail(cause.message, AGENT_INPUT_HINT, 'INVALID_INPUT');
    return false;
  }
}

function fail(message, hint, code) {
  emitActionableError(message, hint, { code });
  process.exitCode = 1;
}
