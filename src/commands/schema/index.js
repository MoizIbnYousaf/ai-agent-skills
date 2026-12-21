import { VERSION } from '../../package-info.js';
import { emitJsonEnvelope } from '../../ui/output.js';
import {
  CATEGORY_ENUM,
  COMMAND_REGISTRY,
  DISTRIBUTION_ENUM,
  FORMAT_ENUM,
  ORIGIN_ENUM,
  SYNC_MODE_ENUM,
  TIER_ENUM,
  TRUST_ENUM,
  WORK_AREA_ENUM,
  getFlagSchema,
  resolveCommandAlias,
} from '../registry.js';
import { buildCommandInputSchema } from './input.js';
import { buildCommandOutputSchema } from './output.js';

const GLOBAL_FLAGS = ['format', 'json', 'project', 'global', 'agent', 'agents', 'dryRun'];

/** Print the machine-readable description of one command, or of the whole CLI. */
export function emitSchemaHelp(command = null) {
  const commands = command ? [resolveCommandAlias(command)] : Object.keys(COMMAND_REGISTRY);

  emitJsonEnvelope('help', {
    binary: 'ai-agent-skills',
    version: VERSION,
    defaults: {
      interactiveOutput: 'text',
      nonTtyOutput: 'json',
    },
    sharedEnums: {
      format: FORMAT_ENUM,
      workArea: WORK_AREA_ENUM,
      category: CATEGORY_ENUM,
      trust: TRUST_ENUM,
      tier: TIER_ENUM,
      distribution: DISTRIBUTION_ENUM,
      origin: ORIGIN_ENUM,
      syncMode: SYNC_MODE_ENUM,
    },
    globalFlags: GLOBAL_FLAGS.map(describeFlag),
    commands: commands.map(describeCommand),
  });
}

/** `option` is the spelling for the command line. `name` is the one for JSON input. */
function describeFlag(name) {
  const option = `--${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
  return { option, ...getFlagSchema(name) };
}

function describeCommand(name) {
  const { aliases, summary, args, flags } = COMMAND_REGISTRY[name];
  return {
    name,
    aliases,
    summary,
    args,
    flags: flags.map(describeFlag),
    inputSchema: buildCommandInputSchema(name),
    outputSchema: buildCommandOutputSchema(name),
  };
}
