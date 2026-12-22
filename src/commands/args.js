import { loadConfig } from '../config.js';
import { AGENT_PATHS } from '../paths.js';
import { isKnownCommand, resolveCommandAlias } from './registry.js';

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
  '-f': { force: true },
  '--force': { force: true },
  '--feature': { featured: true },
  '--featured': { featured: true },
  '--unfeature': { featured: false },
  '--verify': { trust: 'verified' },
  '--unverify': { clearVerified: true },
  '--clear-verified': { clearVerified: true },
  '--remove': { remove: true },
  '--import': { importMode: true },
  '--auto-classify': { autoClassify: true },
  '--agent-access': { agentAccess: true },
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

const isAgentFlag = (arg) => arg.startsWith('--') && Object.hasOwn(AGENT_PATHS, arg.slice(2));

const isKnownFlag = (arg) =>
  [SWITCHES, VALUES, INTEGERS].some((flags) => Object.hasOwn(flags, arg)) ||
  ['--skill', '--agent', '-a', '--agents'].includes(arg) ||
  isAgentFlag(arg);

/** `--flag=value` means the same as `--flag value`. */
function splitAssignments(argv) {
  return argv.flatMap((arg) => {
    const [, flag, value] = arg.match(/^(--[a-z-]+)=(.*)$/s) || [];
    return flag && isKnownFlag(flag) ? [flag, value] : [arg];
  });
}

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
    configuredAgent: false,
    installed: false,
    all: false,
    dryRun: false,
    noDeps: false,
    force: false,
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
    agentAccess: false,
    help: false,
    problem: null,
  };
}

/**
 * Read the command line. `problem` explains the first argument that makes no sense, because
 * ignoring one can do harm: `uninstall pdf --dryrun` must not delete anything.
 */
export function parseArgs(args) {
  const argv = splitAssignments(args);
  const result = createDefaults();
  const report = (message) => {
    result.problem ||= message;
  };

  const addAgent = (name) => {
    result.explicitAgent = true;
    const list = Object.hasOwn(AGENT_PATHS, name) ? result.agents : result.unknownAgents;
    if (!list.includes(name)) list.push(name);
  };

  /** The argument after the flag at `index`. */
  const readValue = (index) => {
    const value = argv[index + 1];
    if (value === undefined || isKnownFlag(value)) report(`${argv[index]} needs a value.`);
    return value;
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (Object.hasOwn(SWITCHES, arg)) {
      Object.assign(result, SWITCHES[arg]);
    } else if (Object.hasOwn(VALUES, arg)) {
      result[VALUES[arg]] = readValue(i++) ?? null;
    } else if (Object.hasOwn(INTEGERS, arg)) {
      // NaN is reported later as an invalid value, with the command's name.
      result[INTEGERS[arg]] = Number.parseInt(readValue(i++), 10);
    } else if (arg === '--skill') {
      result.skillFilters.push(readValue(i++) ?? '');
    } else if (arg === '--agent' || arg === '-a') {
      addAgent(readValue(i++) ?? '');
    } else if (arg === '--agents') {
      const names = (readValue(i++) ?? '').split(',').map((name) => name.trim());
      names.filter(Boolean).forEach(addAgent);
    } else if (isAgentFlag(arg)) {
      addAgent(arg.slice(2));
    } else if (!result.command && (isKnownCommand(arg) || !arg.startsWith('-'))) {
      result.command = arg;
    } else if (arg === '--help' || arg === '-h') {
      result.help = true;
    } else if (arg.startsWith('-')) {
      report(`Unknown option: ${arg}`);
    } else if (!result.param) {
      result.param = arg;
    } else if (resolveCommandAlias(result.command) === 'search') {
      result.param += ` ${arg}`;
    } else {
      report(`Unexpected argument: ${arg}`);
    }
  }

  if (result.allAgents) result.agents = Object.keys(AGENT_PATHS);
  return result;
}

/** Without an agent on the command line, use the ones from `config`, and otherwise Claude Code. */
export function applyConfiguredAgents(parsed) {
  if (parsed.agents.length > 0) return;
  const { agents, defaultAgent } = loadConfig();
  const configured = [agents ?? defaultAgent].flat().filter((name) => Object.hasOwn(AGENT_PATHS, name));
  parsed.agents = configured.length > 0 ? configured : [DEFAULT_AGENT];
  parsed.configuredAgent = configured.length > 0;
}
