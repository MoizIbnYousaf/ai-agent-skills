export const SWIFT_SHORTCUT = 'swift';

export const MKTG_SHORTCUT = 'mktg';

export const FORMAT_ENUM = ['text', 'json'];

export const WORK_AREA_ENUM = ['frontend', 'backend', 'mobile', 'workflow', 'agent-engineering', 'marketing'];

export const CATEGORY_ENUM = ['development', 'document', 'creative', 'business', 'productivity'];

export const TRUST_ENUM = ['listed', 'verified'];

export const TIER_ENUM = ['house', 'upstream'];

export const DISTRIBUTION_ENUM = ['bundled', 'live'];

export const ORIGIN_ENUM = ['authored', 'curated', 'adapted'];

export const SYNC_MODE_ENUM = ['snapshot', 'live', 'authored', 'adapted'];

const FLAG_DEFINITIONS = {
  format: { type: 'enum', enum: FORMAT_ENUM, default: null, description: 'Output format.' },
  project: { type: 'boolean', alias: '-p', default: false, description: 'Target project scope.' },
  global: { type: 'boolean', alias: '-g', default: false, description: 'Target global scope.' },
  skill: { type: 'string[]', default: [], description: 'Select named skills from a source.' },
  list: { type: 'boolean', default: false, description: 'List skills without installing or mutating.' },
  yes: { type: 'boolean', alias: '-y', default: false, description: 'Skip interactive confirmation.' },
  all: { type: 'boolean', default: false, description: 'Apply to both global and project scope.' },
  dryRun: {
    type: 'boolean',
    alias: '-n',
    default: false,
    description: 'Show what would happen without changing files.',
  },
  noDeps: { type: 'boolean', default: false, description: 'Skip dependency expansion for catalog installs.' },
  force: {
    type: 'boolean',
    alias: '-f',
    default: false,
    description: 'Replace a skill folder that this CLI did not install.',
  },
  agent: { type: 'string', alias: '-a', default: null, description: 'Legacy explicit agent target.' },
  agents: { type: 'string[]', default: [], description: 'Legacy explicit agent targets.' },
  installed: {
    type: 'boolean',
    alias: '-i',
    default: false,
    description: 'Show installed skills instead of the catalog.',
  },
  category: {
    type: 'enum',
    alias: '-c',
    enum: CATEGORY_ENUM,
    default: null,
    description: 'Filter by category.',
  },
  area: { type: 'string', default: null, description: 'Filter or place a skill into a work area shelf.' },
  areas: { type: 'string', default: null, description: 'Comma-separated work area ids for init-library.' },
  collection: { type: 'string', default: null, description: 'Filter or target a curated collection.' },
  removeFromCollection: {
    type: 'string',
    default: null,
    description: 'Remove a skill from a curated collection.',
  },
  tags: { type: 'string', alias: '-t', default: null, description: 'Comma-separated tags.' },
  labels: { type: 'string', default: null, description: 'Comma-separated labels.' },
  notes: { type: 'string', default: null, description: 'Curator notes.' },
  why: { type: 'string', default: null, description: 'Why the skill belongs in the library.' },
  branch: { type: 'string', default: null, description: 'Shelf branch label.' },
  trust: { type: 'enum', enum: TRUST_ENUM, default: null, description: 'Trust level.' },
  description: { type: 'string', default: null, description: 'Skill description override.' },
  lastVerified: { type: 'string', default: null, description: 'Last verification date.' },
  feature: { type: 'boolean', default: false, description: 'Mark a skill as featured.' },
  unfeature: { type: 'boolean', default: false, description: 'Remove featured state.' },
  verify: { type: 'boolean', default: false, description: 'Mark a skill as verified.' },
  clearVerified: { type: 'boolean', default: false, description: 'Clear verified state.' },
  remove: { type: 'boolean', default: false, description: 'Remove a skill from the catalog.' },
  json: {
    type: 'boolean',
    default: false,
    description: 'Help/describe: emit schema JSON. Mutations: read a JSON payload from stdin.',
  },
  fields: { type: 'string', default: null, description: 'Comma-separated field mask for JSON read output.' },
  limit: { type: 'integer', default: null, description: 'Limit JSON read results.' },
  offset: { type: 'integer', default: null, description: 'Offset JSON read results.' },
  import: { type: 'boolean', default: false, description: 'Import discovered skills into a workspace.' },
  autoClassify: {
    type: 'boolean',
    default: false,
    description: 'Attempt heuristic work area assignment during import.',
  },
  agentAccess: {
    type: 'boolean',
    default: false,
    description: 'Let an agent on this machine look around in the browser, through `mcp`.',
  },
};

export const COMMAND_REGISTRY = {
  browse: {
    aliases: ['b'],
    summary: 'Browse the library in the terminal.',
    args: [],
    flags: ['project', 'global', 'agent', 'agentAccess', 'format'],
  },
  mcp: {
    aliases: [],
    summary: 'MCP server for a browser that was opened with --agent-access. It can look, and change nothing.',
    args: [],
    flags: [],
  },
  [SWIFT_SHORTCUT]: {
    aliases: [],
    summary: 'Install the curated Swift hub.',
    args: [],
    flags: ['project', 'global', 'all', 'list', 'force', 'dryRun', 'format'],
  },
  [MKTG_SHORTCUT]: {
    aliases: ['marketing-cli'],
    summary: 'Install the curated mktg marketing pack.',
    args: [],
    flags: ['project', 'global', 'all', 'list', 'force', 'dryRun', 'format'],
  },
  list: {
    aliases: ['ls'],
    summary: 'List catalog skills.',
    args: [],
    flags: [
      'installed',
      'category',
      'tags',
      'collection',
      'area',
      'project',
      'global',
      'fields',
      'limit',
      'offset',
      'format',
    ],
  },
  collections: {
    aliases: [],
    summary: 'Browse curated collections.',
    args: [],
    flags: ['fields', 'limit', 'offset', 'format'],
  },
  install: {
    aliases: ['i'],
    summary: 'Install skills from the library or an external source.',
    args: [{ name: 'source', required: false, type: 'string' }],
    flags: [
      'project',
      'global',
      'collection',
      'skill',
      'list',
      'yes',
      'all',
      'force',
      'dryRun',
      'noDeps',
      'agent',
      'agents',
      'fields',
      'limit',
      'offset',
      'format',
    ],
  },
  add: {
    aliases: [],
    summary: 'Add a bundled pick, upstream repo skill, or house copy to a workspace.',
    args: [{ name: 'source', required: true, type: 'string' }],
    flags: [
      'list',
      'skill',
      'area',
      'branch',
      'category',
      'tags',
      'labels',
      'notes',
      'trust',
      'why',
      'description',
      'collection',
      'lastVerified',
      'feature',
      'clearVerified',
      'remove',
      'dryRun',
      'json',
      'format',
    ],
  },
  uninstall: {
    aliases: ['remove', 'rm'],
    summary: 'Remove an installed skill.',
    args: [{ name: 'name', required: true, type: 'string' }],
    flags: ['project', 'global', 'agent', 'agents', 'dryRun', 'json', 'format'],
  },
  sync: {
    aliases: ['update', 'upgrade'],
    summary: 'Refresh installed skills.',
    args: [{ name: 'name', required: false, type: 'string' }],
    flags: ['all', 'project', 'global', 'agent', 'agents', 'dryRun', 'format'],
  },
  search: {
    aliases: ['s', 'find'],
    summary: 'Search the catalog.',
    args: [{ name: 'query', required: true, type: 'string' }],
    flags: ['category', 'collection', 'area', 'fields', 'limit', 'offset', 'format'],
  },
  info: {
    aliases: ['show'],
    summary: 'Show skill details and provenance.',
    args: [{ name: 'name', required: true, type: 'string' }],
    flags: ['fields', 'format'],
  },
  preview: {
    aliases: [],
    summary: 'Preview a skill body or upstream summary.',
    args: [{ name: 'name', required: true, type: 'string' }],
    flags: ['fields', 'format'],
  },
  catalog: {
    aliases: [],
    summary: 'Add upstream skills to the catalog without vendoring files.',
    args: [{ name: 'repo', required: true, type: 'string' }],
    flags: [
      'list',
      'skill',
      'area',
      'branch',
      'category',
      'tags',
      'labels',
      'notes',
      'trust',
      'why',
      'description',
      'collection',
      'dryRun',
      'json',
      'format',
    ],
  },
  curate: {
    aliases: [],
    summary: 'Edit catalog metadata and placement.',
    args: [{ name: 'name', required: true, type: 'string' }],
    flags: [
      'area',
      'branch',
      'category',
      'tags',
      'labels',
      'notes',
      'trust',
      'why',
      'description',
      'collection',
      'removeFromCollection',
      'feature',
      'unfeature',
      'verify',
      'clearVerified',
      'remove',
      'yes',
      'dryRun',
      'json',
      'format',
    ],
  },
  vendor: {
    aliases: [],
    summary: 'Create a house copy from an explicit source.',
    args: [{ name: 'source', required: true, type: 'string' }],
    flags: [
      'list',
      'skill',
      'area',
      'branch',
      'category',
      'tags',
      'labels',
      'notes',
      'trust',
      'why',
      'description',
      'collection',
      'lastVerified',
      'feature',
      'clearVerified',
      'remove',
      'dryRun',
      'json',
      'format',
    ],
  },
  check: {
    aliases: [],
    summary: 'Compare installed skills with their sources.',
    args: [],
    flags: ['project', 'global', 'format'],
  },
  doctor: {
    aliases: [],
    summary: 'Diagnose install issues.',
    args: [],
    flags: ['agent', 'agents', 'format'],
  },
  validate: {
    aliases: [],
    summary: 'Validate a skill directory, or the library you are in.',
    args: [{ name: 'path', required: false, type: 'string' }],
    flags: ['format'],
  },
  init: {
    aliases: [],
    summary: 'Create a new SKILL.md template.',
    args: [{ name: 'name', required: false, type: 'string' }],
    flags: ['dryRun', 'format'],
  },
  'init-library': {
    aliases: [],
    summary: 'Create a managed library workspace.',
    args: [{ name: 'name', required: true, type: 'string' }],
    flags: ['areas', 'import', 'autoClassify', 'dryRun', 'json', 'format'],
  },
  import: {
    aliases: [],
    summary: 'Import local skills into the active managed workspace.',
    args: [{ name: 'path', required: false, type: 'string' }],
    flags: ['autoClassify', 'dryRun', 'format'],
  },
  'build-docs': {
    aliases: [],
    summary: 'Regenerate README.md and WORK_AREAS.md in a workspace.',
    args: [],
    flags: ['dryRun', 'format'],
  },
  config: {
    aliases: [],
    summary: 'Manage CLI settings.',
    args: [],
    flags: ['format'],
  },
  help: {
    aliases: ['--help', '-h'],
    summary: 'Show CLI help.',
    args: [{ name: 'command', required: false, type: 'string' }],
    flags: ['format', 'json'],
  },
  describe: {
    aliases: [],
    summary: 'Show machine-readable schema for one command.',
    args: [{ name: 'command', required: true, type: 'string' }],
    flags: ['format', 'json'],
  },
  version: {
    aliases: ['--version', '-v'],
    summary: 'Show CLI version.',
    args: [],
    flags: ['format'],
  },
};

const COMMAND_ALIAS_MAP = Object.entries(COMMAND_REGISTRY).reduce((map, [name, definition]) => {
  map.set(name, name);
  for (const alias of definition.aliases || []) {
    map.set(alias, name);
  }
  return map;
}, new Map());

export function resolveCommandAlias(command) {
  return COMMAND_ALIAS_MAP.get(command) || command;
}

export function getCommandDefinition(command) {
  const canonical = resolveCommandAlias(command);
  return COMMAND_REGISTRY[canonical] || null;
}

export function getFlagSchema(flagName) {
  const definition = FLAG_DEFINITIONS[flagName];
  if (!definition) return null;
  return {
    name: flagName,
    ...definition,
  };
}

export function isKnownCommand(command) {
  return COMMAND_ALIAS_MAP.has(command);
}
