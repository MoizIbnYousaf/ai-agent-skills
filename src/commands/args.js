import { loadConfig } from '../config.js';
import { AGENT_PATHS } from '../paths.js';

const DEFAULT_AGENT = 'claude';

/** Flags that take no value: the options each one sets. */
const SWITCHES = {
  '-p': { scope: 'project' },
  '--project': { scope: 'project' },
  '-g': { scope: 'global' },
  '--global': { scope: 'global' },
  '--json': { json: true },
  '--list': { listMode: true },
  '-y': { yes: true },
  '--yes': { yes: true },
  '-i': { installed: true },
  '--installed': { installed: true },
  '--all': { all: true },
  '--all-agents': { allAgents: true, explicitAgent: true },
  '-n': { dryRun: true },
  '--dry-run': { dryRun: true },
  '--no-deps': { noDeps: true },
  '--feature': { featured: true },
  '--unfeature': { featured: false },
  '--verify': { trust: 'verified' },
  '--unverify': { clearVerified: true },
  '--clear-verified': { clearVerified: true },
  '--remove': { remove: true },
  '--import': { importMode: true },
  '--auto-classify': { autoClassify: true },
};

/** Flags followed by a value: the option that receives it. */
const VALUES = {
  '--format': 'format',
  '-t': 'tags',
  '--tag': 'tags',
  '--tags': 'tags',
  '--labels': 'labels',
  '--notes': 'notes',
  '--why': 'why',
  '--branch': 'branch',
  '--trust': 'trust',
  '--description': 'description',
  '--last-verified': 'lastVerified',
  '-c': 'category',
  '--category': 'category',
  '--area': 'workArea',
  '--work-area': 'workArea',
  '--areas': 'workAreas',
  '--collection': 'collection',
  '--remove-from-collection': 'collectionRemove',
  '--fields': 'fields',
  '--ref': 'ref',
};

const INTEGERS = { '--limit': 'limit', '--offset': 'offset' };

function createDefaults() {
  return {
    command: null,
    param: null,
    format: null,
    json: false,
    scope: null,
    agents: [],
    unknownAgents: [],
    allAgents: false,
    explicitAgent: false,
    installed: false,
    all: false,
    dryRun: false,
    noDeps: false,
    tags: null,
    labels: null,
    notes: null,
    why: null,
    branch: null,
    trust: null,
    description: null,
    lastVerified: null,
    featured: null,
    clearVerified: false,
    remove: false,
    category: null,
    workArea: null,
    workAreas: null,
    collection: null,
    collectionRemove: null,
    fields: null,
    ref: null,
    limit: null,
    offset: null,
    skillFilters: [],
    listMode: false,
    yes: false,
    importMode: false,
    autoClassify: false,
  };
}

export function parseArgs(argv) {
  const result = createDefaults();

  const addAgent = (name) => {
    result.explicitAgent = true;
    const list = Object.hasOwn(AGENT_PATHS, name) ? result.agents : result.unknownAgents;
    if (!list.includes(name)) list.push(name);
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (Object.hasOwn(SWITCHES, arg)) {
      Object.assign(result, SWITCHES[arg]);
    } else if (Object.hasOwn(VALUES, arg)) {
      result[VALUES[arg]] = argv[++i] ?? null;
    } else if (Object.hasOwn(INTEGERS, arg)) {
      // NaN is reported later as an invalid value, with the command's name.
      result[INTEGERS[arg]] = Number.parseInt(argv[++i], 10);
    } else if (arg === '--skill') {
      if (argv[i + 1]) result.skillFilters.push(argv[++i]);
    } else if (arg === '--agent' || arg === '-a') {
      addAgent((argv[++i] || DEFAULT_AGENT).replace(/^-+/, ''));
    } else if (arg === '--agents') {
      const names = (argv[++i] || '').split(',').map((name) => name.trim());
      names.filter(Boolean).forEach(addAgent);
    } else if (arg.startsWith('--') && Object.hasOwn(AGENT_PATHS, arg.slice(2))) {
      addAgent(arg.slice(2));
    } else if (!result.command) {
      result.command = arg;
    } else if (!result.param && !arg.startsWith('--')) {
      result.param = arg;
    }
  }

  if (result.allAgents) {
    result.agents = Object.keys(AGENT_PATHS);
  } else if (result.agents.length === 0) {
    result.agents = getConfiguredAgents();
  }
  return result;
}

function getConfiguredAgents() {
  const agents = (loadConfig().agents || []).filter((name) => Object.hasOwn(AGENT_PATHS, name));
  return agents.length > 0 ? agents : [DEFAULT_AGENT];
}
