import * as results from './results.js';
import { arraySchema, enumSchema, nullableSchema, objectSchema, stringSchema } from './types.js';

const ERROR = objectSchema(
  {
    code: stringSchema('Stable machine-readable error code.'),
    message: stringSchema('Human-readable error message.'),
    hint: nullableSchema(stringSchema('Optional recovery hint.')),
  },
  ['code', 'message'],
);

/** A command that prints one JSON document. */
function envelope(data, description = null) {
  return (command) => ({
    format: 'json-envelope',
    schema: objectSchema(
      {
        command: stringSchema('Resolved command name.', { const: command }),
        status: enumSchema(['ok', 'error'], 'Command status.'),
        data,
        errors: arraySchema(ERROR, 'Structured errors.'),
      },
      ['command', 'status', 'data', 'errors'],
      description,
    ),
  });
}

/** A command that prints one JSON record per line: a summary, then the items. */
function stream(summary, item, description = 'One record per line in JSON mode.') {
  return (command) => ({
    format: 'ndjson',
    stream: true,
    recordSchema: objectSchema(
      {
        command: stringSchema('Resolved command name.', { const: command }),
        status: enumSchema(['ok', 'error'], 'Command status.'),
        data: objectSchema(
          { kind: stringSchema('Record type discriminator.') },
          ['kind'],
          'Per-record payload.',
        ),
        errors: arraySchema(ERROR),
      },
      ['command', 'status', 'data', 'errors'],
      description,
    ),
    records: { summary, item },
  });
}

const MUTATION = [
  envelope(results.MESSAGES),
  envelope(results.PLANNED_ACTIONS, 'Dry-run response variant when supported.'),
];

/** Commands with a list can answer in any of its forms. */
const OUTPUTS = {
  list: stream(results.LIST_SUMMARY, results.SKILL_ITEM),
  search: stream(results.SEARCH_SUMMARY, results.SKILL_ITEM),
  collections: stream(results.COLLECTIONS_SUMMARY, results.COLLECTION_ITEM),
  info: envelope(results.SKILL_DETAILS),
  preview: envelope(results.SKILL_PREVIEW),
  install: [
    envelope(results.MESSAGES, 'Default JSON envelope in non-streaming install flows.'),
    stream(
      results.INSTALL_SUMMARY,
      results.INSTALL_ITEM,
      'Streamed rows for remote workspace listing and parseable install plans.',
    ),
  ],
  help: envelope(results.CLI_DESCRIPTION),
  describe: envelope(results.CLI_DESCRIPTION),
  'init-library': [
    envelope(results.NEW_LIBRARY),
    envelope(results.IMPORT_RESULT, 'Returned when `init-library` chains directly into `--import`.'),
    envelope(results.PLANNED_ACTIONS, 'Dry-run response variant.'),
  ],
  import: envelope(results.IMPORT_RESULT),
  'build-docs': envelope(results.BUILT_DOCS),
  config: envelope(results.CONFIG),
  check: envelope(results.CHECK_REPORT),
  doctor: envelope(results.DOCTOR_REPORT),
  validate: envelope(results.VALIDATION_REPORT),
  version: envelope(results.VERSION_INFO),
  add: MUTATION,
  catalog: MUTATION,
  vendor: MUTATION,
  curate: MUTATION,
  uninstall: MUTATION,
  sync: MUTATION,
  browse: MUTATION,
  // It speaks the Model Context Protocol, one message for each line.
  mcp: () => ({ format: 'json-rpc' }),
  swift: MUTATION,
  mktg: MUTATION,
  init: MUTATION,
};

const DEFAULT_OUTPUT = envelope(results.MESSAGES);

export function buildCommandOutputSchema(command) {
  const output = OUTPUTS[command] ?? DEFAULT_OUTPUT;
  return Array.isArray(output) ? { variants: output.map((build) => build(command)) } : output(command);
}
